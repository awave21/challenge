const express = require('express');
const rateLimit = require('express-rate-limit');
const { query } = require('../config/database');
const { authMiddleware, roleMiddleware, logSecurityEvent, getClientIP } = require('../middleware/auth');

const router = express.Router();

/**
 * КРИТИЧЕСКИЕ ENDPOINTS: Управление ролями пользователей
 * Эти endpoints позволяют владельцам и администраторам управлять правами доступа
 * ВНИМАНИЕ: Эти endpoints требуют высокого уровня безопасности
 */

// Rate limiting для операций с ролями
const roleManagementLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 минут
  max: 20, // максимум 20 операций за 5 минут
  message: {
    error: 'Too Many Requests',
    message: 'Слишком много операций с ролями. Попробуйте позже.',
    code: 'ROLE_MANAGEMENT_RATE_LIMIT'
  }
});

/**
 * POST /roles/bootstrap-owner - Назначение первого владельца
 * КРИТИЧЕСКИЙ ENDPOINT: Решает Bootstrap Problem
 * Может быть использован только ОДИН РАЗ для назначения первого owner
 */
router.post('/bootstrap-owner', roleManagementLimiter, async (req, res) => {
  const startTime = Date.now();
  
  try {
    const { telegram_id, secret_key } = req.body;
    
    // Проверка секретного ключа (должен быть в .env)
    const expectedSecret = process.env.BOOTSTRAP_SECRET_KEY;
    if (!expectedSecret || secret_key !== expectedSecret) {
      await logSecurityEvent(req, 'bootstrap_owner_invalid_secret', {
        telegram_id,
        provided_secret: secret_key ? 'provided' : 'missing'
      });
      
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Неверный секретный ключ',
        code: 'INVALID_BOOTSTRAP_SECRET'
      });
    }
    
    // Проверка, что еще нет владельцев
    const existingOwnersResult = await query(`
      SELECT COUNT(*) as count 
      FROM user_roles ur 
      JOIN roles r ON ur.role_id = r.id 
      WHERE r.name = 'owner' AND ur.is_active = true
    `);
    
    const existingOwnersCount = parseInt(existingOwnersResult.rows[0].count);
    if (existingOwnersCount > 0) {
      await logSecurityEvent(req, 'bootstrap_owner_already_exists', {
        telegram_id,
        existing_owners_count: existingOwnersCount
      });
      
      return res.status(409).json({
        error: 'Conflict',
        message: 'Владелец уже существует в системе',
        code: 'OWNER_ALREADY_EXISTS'
      });
    }
    
    // Поиск пользователя по telegram_id
    const userResult = await query(
      'SELECT * FROM users WHERE telegram_id = $1',
      [telegram_id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Пользователь не найден. Сначала войдите в систему.',
        code: 'USER_NOT_FOUND'
      });
    }
    
    const user = userResult.rows[0];
    
    // Получение роли owner
    const ownerRoleResult = await query(
      'SELECT * FROM roles WHERE name = $1',
      ['owner']
    );
    
    if (ownerRoleResult.rows.length === 0) {
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Роль owner не найдена в системе',
        code: 'OWNER_ROLE_MISSING'
      });
    }
    
    const ownerRole = ownerRoleResult.rows[0];
    
    // Назначение роли owner
    await query(`
      INSERT INTO user_roles (user_id, role_id, assigned_by, assigned_at, is_active)
      VALUES ($1, $2, NULL, NOW(), true)
      ON CONFLICT (user_id, role_id) 
      DO UPDATE SET is_active = true, assigned_at = NOW()
    `, [user.id, ownerRole.id]);
    
    // Логирование критического события
    await logSecurityEvent(req, 'bootstrap_owner_success', {
      user_id: user.id,
      telegram_id: user.telegram_id,
      username: user.username,
      response_time: Date.now() - startTime
    });
    
    res.json({
      success: true,
      message: 'Владелец успешно назначен',
      data: {
        user: {
          id: user.id,
          telegram_id: user.telegram_id,
          username: user.username,
          first_name: user.first_name,
          last_name: user.last_name
        },
        role: {
          name: ownerRole.name,
          level: ownerRole.level
        }
      }
    });
    
  } catch (error) {
    console.error('Ошибка назначения владельца:', error);
    
    await logSecurityEvent(req, 'bootstrap_owner_error', {
      telegram_id: req.body.telegram_id,
      error: error.message,
      response_time: Date.now() - startTime
    });
    
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка назначения владельца',
      code: 'BOOTSTRAP_OWNER_ERROR'
    });
  }
});

/**
 * GET /roles/users - Получение списка пользователей с ролями
 * Доступно только для admin и owner
 */
router.get('/users', authMiddleware, roleMiddleware(['admin', 'owner']), async (req, res) => {
  try {
    const { page = 1, limit = 50, search = '', role_filter = '' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    let whereClause = 'WHERE 1=1';
    let queryParams = [];
    let paramIndex = 1;
    
    // Поиск по имени/username
    if (search) {
      whereClause += ` AND (u.username ILIKE $${paramIndex} OR u.first_name ILIKE $${paramIndex} OR u.last_name ILIKE $${paramIndex})`;
      queryParams.push(`%${search}%`);
      paramIndex++;
    }
    
    // Фильтр по роли
    if (role_filter) {
      whereClause += ` AND EXISTS (
        SELECT 1 FROM user_roles ur2 
        JOIN roles r2 ON ur2.role_id = r2.id 
        WHERE ur2.user_id = u.id AND r2.name = $${paramIndex} AND ur2.is_active = true
      )`;
      queryParams.push(role_filter);
      paramIndex++;
    }
    
    // Основной запрос
    const usersResult = await query(`
      SELECT u.id, u.telegram_id, u.username, u.first_name, u.last_name,
             u.points, u.is_blocked, u.joined_at, u.last_activity,
             COALESCE(
               JSON_AGG(
                 JSON_BUILD_OBJECT(
                   'name', r.name,
                   'level', r.level,
                   'assigned_at', ur.assigned_at,
                   'assigned_by', ur.assigned_by,
                   'expires_at', ur.expires_at
                 )
               ) FILTER (WHERE r.id IS NOT NULL AND ur.is_active = true),
               '[]'::json
             ) as roles,
             MAX(r.level) as max_role_level
      FROM users u
      LEFT JOIN user_roles ur ON u.id = ur.user_id
        AND ur.is_active = true
        AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
      LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
      ${whereClause}
      GROUP BY u.id
      ORDER BY u.last_activity DESC NULLS LAST
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `, [...queryParams, parseInt(limit), offset]);
    
    // Подсчет общего количества
    const countResult = await query(`
      SELECT COUNT(DISTINCT u.id) as total
      FROM users u
      LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
      LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
      ${whereClause}
    `, queryParams);
    
    const total = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(total / parseInt(limit));
    
    res.json({
      success: true,
      data: {
        users: usersResult.rows.map(user => ({
          ...user,
          max_role_level: user.max_role_level || 1
        })),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages,
          hasNext: parseInt(page) < totalPages,
          hasPrev: parseInt(page) > 1
        }
      }
    });
    
  } catch (error) {
    console.error('Ошибка получения списка пользователей:', error);
    
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка получения списка пользователей',
      code: 'USERS_LIST_ERROR'
    });
  }
});

/**
 * POST /roles/assign - Назначение роли пользователю
 * Доступно только для owner (назначение admin) и admin (назначение user)
 */
router.post('/assign', authMiddleware, roleManagementLimiter, async (req, res) => {
  const startTime = Date.now();
  
  try {
    // Извлекаем данные из req.body или req.body.data (для совместимости с фронтендом)
    const requestData = req.body?.data || req.body || {};
    const { user_id, role_name, expires_at } = requestData;
    const assignedBy = req.user.id;
    
    // Валидация входных данных
    if (!user_id || !role_name) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'user_id и role_name обязательны',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }
    
    // Проверка существования пользователя
    const userResult = await query('SELECT * FROM users WHERE id = $1', [user_id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Пользователь не найден',
        code: 'USER_NOT_FOUND'
      });
    }
    
    const targetUser = userResult.rows[0];
    
    // Проверка существования роли
    const roleResult = await query('SELECT * FROM roles WHERE name = $1', [role_name]);
    if (roleResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Роль не найдена',
        code: 'ROLE_NOT_FOUND'
      });
    }
    
    const targetRole = roleResult.rows[0];
    
    // Проверка прав назначения
    const canAssign = await checkRoleAssignmentPermission(req.user, targetRole.name, user_id);
    if (!canAssign.allowed) {
      await logSecurityEvent(req, 'role_assignment_denied', {
        assigner_id: assignedBy,
        target_user_id: user_id,
        target_role: role_name,
        reason: canAssign.reason
      });
      
      return res.status(403).json({
        error: 'Forbidden',
        message: canAssign.reason,
        code: 'ROLE_ASSIGNMENT_DENIED'
      });
    }
    
    // Проверка, что пользователь не назначает роль самому себе (кроме owner)
    const ownerTelegramId = process.env.OWNER_TELEGRAM_ID;
    const isOwner = ownerTelegramId && req.user.telegram_id === ownerTelegramId;
    
    if (assignedBy === user_id && !isOwner) {
      await logSecurityEvent(req, 'self_role_assignment_attempt', {
        user_id: assignedBy,
        target_role: role_name
      });
      
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Нельзя назначать роли самому себе',
        code: 'SELF_ASSIGNMENT_DENIED'
      });
    }
    
    // Назначение роли
    const assignResult = await query(`
      INSERT INTO user_roles (user_id, role_id, assigned_by, assigned_at, expires_at, is_active)
      VALUES ($1, $2, $3, NOW(), $4, true)
      ON CONFLICT (user_id, role_id) 
      DO UPDATE SET 
        assigned_by = $3,
        assigned_at = NOW(),
        expires_at = $4,
        is_active = true
      RETURNING *
    `, [user_id, targetRole.id, assignedBy, expires_at || null]);
    
    // Логирование назначения роли
    await logSecurityEvent(req, 'role_assigned', {
      assigner_id: assignedBy,
      target_user_id: user_id,
      target_telegram_id: targetUser.telegram_id,
      role_name: targetRole.name,
      role_level: targetRole.level,
      expires_at: expires_at || null,
      response_time: Date.now() - startTime
    });
    
    res.json({
      success: true,
      message: `Роль ${targetRole.name} назначена пользователю ${targetUser.username || targetUser.first_name}`,
      data: {
        assignment: assignResult.rows[0],
        user: {
          id: targetUser.id,
          telegram_id: targetUser.telegram_id,
          username: targetUser.username,
          first_name: targetUser.first_name,
          last_name: targetUser.last_name
        },
        role: {
          name: targetRole.name,
          level: targetRole.level
        }
      }
    });
    
  } catch (error) {
    console.error('Ошибка назначения роли:', error);
    
    await logSecurityEvent(req, 'role_assignment_error', {
      assigner_id: req.user?.id,
      target_user_id: req.body?.data?.user_id || req.body?.user_id,
      target_role: req.body?.data?.role_name || req.body?.role_name,
      error: error.message,
      response_time: Date.now() - startTime
    });
    
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка назначения роли',
      code: 'ROLE_ASSIGNMENT_ERROR'
    });
  }
});

/**
 * POST /roles/revoke - Отзыв роли у пользователя
 * Доступно только для owner и admin
 */
router.post('/revoke', authMiddleware, roleManagementLimiter, async (req, res) => {
  const startTime = Date.now();
  
  try {
    // Отладочный вывод для понимания структуры запроса
    console.log('🔍 DELETE /roles/revoke - req.body:', JSON.stringify(req.body, null, 2));
    
    // Извлекаем данные из req.body или req.body.data (для совместимости с фронтендом)
    const requestData = req.body?.data || req.body || {};
    const { user_id, role_name } = requestData;
    const revokedBy = req.user.id;
    
    console.log('🔍 Extracted data:', { user_id, role_name, revokedBy });
    
    // Валидация входных данных
    if (!user_id || !role_name) {
      console.warn('⚠️ Missing required fields:', { user_id, role_name, requestData });
      return res.status(400).json({
        error: 'Bad Request',
        message: 'user_id и role_name обязательны',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }
    
    // Проверка существования пользователя
    const userResult = await query('SELECT * FROM users WHERE id = $1', [user_id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Пользователь не найден',
        code: 'USER_NOT_FOUND'
      });
    }
    
    const targetUser = userResult.rows[0];
    
    // Проверка существования роли
    const roleResult = await query('SELECT * FROM roles WHERE name = $1', [role_name]);
    if (roleResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Роль не найдена',
        code: 'ROLE_NOT_FOUND'
      });
    }
    
    const targetRole = roleResult.rows[0];
    
    // Проверка прав отзыва
    const canRevoke = await checkRoleRevocationPermission(req.user, targetRole.name, user_id);
    if (!canRevoke.allowed) {
      await logSecurityEvent(req, 'role_revocation_denied', {
        revoker_id: revokedBy,
        target_user_id: user_id,
        target_role: role_name,
        reason: canRevoke.reason
      });
      
      return res.status(403).json({
        error: 'Forbidden',
        message: canRevoke.reason,
        code: 'ROLE_REVOCATION_DENIED'
      });
    }
    
    // Отзыв роли
    const revokeResult = await query(`
      UPDATE user_roles
      SET is_active = false
      WHERE user_id = $1 AND role_id = $2 AND is_active = true
      RETURNING *
    `, [user_id, targetRole.id]);
    
    if (revokeResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Активная роль не найдена у пользователя',
        code: 'ACTIVE_ROLE_NOT_FOUND'
      });
    }
    
    // Логирование отзыва роли
    await logSecurityEvent(req, 'role_revoked', {
      revoker_id: revokedBy,
      target_user_id: user_id,
      target_telegram_id: targetUser.telegram_id,
      role_name: targetRole.name,
      role_level: targetRole.level,
      response_time: Date.now() - startTime
    });
    
    res.json({
      success: true,
      message: `Роль ${targetRole.name} отозвана у пользователя ${targetUser.username || targetUser.first_name}`,
      data: {
        revocation: revokeResult.rows[0],
        user: {
          id: targetUser.id,
          telegram_id: targetUser.telegram_id,
          username: targetUser.username,
          first_name: targetUser.first_name,
          last_name: targetUser.last_name
        },
        role: {
          name: targetRole.name,
          level: targetRole.level
        }
      }
    });
    
  } catch (error) {
    console.error('Ошибка отзыва роли:', error);
    
    await logSecurityEvent(req, 'role_revocation_error', {
      revoker_id: req.user?.id,
      target_user_id: req.body?.data?.user_id || req.body?.user_id,
      target_role: req.body?.data?.role_name || req.body?.role_name,
      error: error.message,
      response_time: Date.now() - startTime
    });
    
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка отзыва роли',
      code: 'ROLE_REVOCATION_ERROR'
    });
  }
});

/**
 * GET /roles/available - Получение доступных ролей
 * Доступно для всех авторизованных пользователей
 */
router.get('/available', authMiddleware, async (req, res) => {
  try {
    const rolesResult = await query(`
      SELECT id, name, level, description, is_active
      FROM roles 
      WHERE is_active = true
      ORDER BY level DESC
    `);
    
    res.json({
      success: true,
      data: {
        roles: rolesResult.rows
      }
    });
    
  } catch (error) {
    console.error('Ошибка получения ролей:', error);
    
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка получения списка ролей',
      code: 'ROLES_LIST_ERROR'
    });
  }
});

// ============================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================================================

/**
 * Проверка прав на назначение роли
 */
async function checkRoleAssignmentPermission(assigner, targetRoleName, targetUserId) {
  // Получаем роли пользователя из базы данных
  const userRolesResult = await query(`
    SELECT r.name, r.level
    FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = $1 AND ur.is_active = true
      AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
  `, [assigner.id]);
  
  const assignerRoles = userRolesResult.rows;
  const roleNames = assignerRoles.map(r => r.name);
  const isOwner = roleNames.includes('owner');
  const isAdmin = roleNames.includes('admin');
  
  // Owner может назначать любые роли
  if (isOwner) {
    console.log(`✅ Role assignment allowed: ${assigner.username} (owner) can assign ${targetRoleName}`);
    return { allowed: true };
  }
  
  // Admin может назначать роли user и admin, но НЕ может назначать owner и НЕ может назначать роли owner'у
  if (isAdmin) {
    // Проверяем, является ли целевой пользователь owner'ом
    const targetUserRolesResult = await query(`
      SELECT r.name
      FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = $1 AND ur.is_active = true
        AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
    `, [targetUserId]);
    
    const targetUserRoles = targetUserRolesResult.rows.map(r => r.name);
    const targetIsOwner = targetUserRoles.includes('owner');
    
    // Admin НЕ может назначать роли owner'у
    if (targetIsOwner) {
      console.warn(`⚠️ Role assignment denied: ${assigner.username} (admin) cannot assign roles to owner`);
      return {
        allowed: false,
        reason: 'Администратор не может назначать роли owner. Только owner может управлять ролями других owner.'
      };
    }
    
    if (targetRoleName === 'owner') {
      console.warn(`⚠️ Role assignment denied: ${assigner.username} (admin) cannot assign owner role`);
      return {
        allowed: false,
        reason: 'Администратор не может назначать роль owner. Только owner может назначать других owner.'
      };
    }
    
    if (targetRoleName === 'user' || targetRoleName === 'admin') {
      console.log(`✅ Role assignment allowed: ${assigner.username} (admin) can assign ${targetRoleName} role`);
      return { allowed: true };
    } else {
      console.warn(`⚠️ Role assignment denied: ${assigner.username} (admin) cannot assign ${targetRoleName}`);
      return {
        allowed: false,
        reason: 'Администратор может назначать только роли user и admin'
      };
    }
  }
  
  // Обычные пользователи не могут назначать роли
  console.warn(`⚠️ Role assignment denied: ${assigner.username} has insufficient permissions [${roleNames.join(', ')}]`);
  return {
    allowed: false,
    reason: `Недостаточно прав для назначения ролей. Ваши роли: [${roleNames.join(', ')}]. Требуется роль admin или owner.`
  };
}

/**
 * Проверка прав на отзыв роли
 */
async function checkRoleRevocationPermission(revoker, targetRoleName, targetUserId) {
  // Получаем роли пользователя из базы данных
  const userRolesResult = await query(`
    SELECT r.name, r.level
    FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = $1 AND ur.is_active = true
      AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
  `, [revoker.id]);
  
  const revokerRoles = userRolesResult.rows;
  const roleNames = revokerRoles.map(r => r.name);
  const isOwner = roleNames.includes('owner');
  
  // Нельзя отзывать роли у самого себя (кроме owner)
  if (revoker.id === targetUserId && !isOwner) {
    console.warn(`⚠️ Role revocation denied: ${revoker.username} cannot revoke own roles`);
    return {
      allowed: false,
      reason: 'Нельзя отзывать роли у самого себя'
    };
  }
  
  // Owner может отзывать любые роли
  if (isOwner) {
    console.log(`✅ Role revocation allowed: ${revoker.username} (owner) can revoke ${targetRoleName}`);
    return { allowed: true };
  }
  
  // Admin может отзывать роли user и admin (но не owner и не у owner'а)
  if (roleNames.includes('admin')) {
    // Проверяем, является ли целевой пользователь owner'ом
    const targetUserRolesResult = await query(`
      SELECT r.name
      FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = $1 AND ur.is_active = true
        AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
    `, [targetUserId]);
    
    const targetUserRoles = targetUserRolesResult.rows.map(r => r.name);
    const targetIsOwner = targetUserRoles.includes('owner');
    
    // Admin НЕ может трогать owner'а (ни отзывать роли, ни менять)
    if (targetIsOwner) {
      console.warn(`⚠️ Role revocation denied: ${revoker.username} (admin) cannot modify owner's roles`);
      return {
        allowed: false,
        reason: 'Администратор не может изменять роли owner. Только owner может управлять ролями других owner.'
      };
    }
    
    if (targetRoleName === 'owner') {
      console.warn(`⚠️ Role revocation denied: ${revoker.username} (admin) cannot revoke owner role`);
      return {
        allowed: false,
        reason: 'Администратор не может отзывать роль owner. Только owner может управлять ролями других owner.'
      };
    }
    
    if (targetRoleName === 'user' || targetRoleName === 'admin') {
      console.log(`✅ Role revocation allowed: ${revoker.username} (admin) can revoke ${targetRoleName} role`);
      return { allowed: true };
    } else {
      console.warn(`⚠️ Role revocation denied: ${revoker.username} (admin) cannot revoke ${targetRoleName}`);
      return {
        allowed: false,
        reason: 'Администратор может отзывать только роли user и admin'
      };
    }
  }
  
  console.warn(`⚠️ Role revocation denied: ${revoker.username} has insufficient permissions [${roleNames.join(', ')}]`);
  return {
    allowed: false,
    reason: `Недостаточно прав для отзыва ролей. Ваши роли: [${roleNames.join(', ')}]. Требуется роль admin или owner.`
  };
}

module.exports = router;