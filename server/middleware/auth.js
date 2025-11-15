const jwtManager = require('../utils/jwt');
const db = require('../config/database');
const crypto = require('crypto');

/**
 * Extract authentication data from request headers
 * Supports both JWT Bearer tokens and Telegram Mini App (TMA) tokens
 */
function extractAuthFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    throw new Error('No authorization header found');
  }

  if (authHeader.startsWith('Bearer ')) {
    return {
      type: 'jwt',
      token: authHeader.substring(7)
    };
  }
  
  if (authHeader.startsWith('TMA ')) {
    return {
      type: 'tma',
      initData: authHeader.substring(4)
    };
  }
  
  throw new Error('Unsupported authorization header format');
}

/**
 * Legacy function for backward compatibility
 * @deprecated Use extractAuthFromRequest instead
 */
function extractTokenFromRequest(req) {
  const auth = extractAuthFromRequest(req);
  if (auth.type !== 'jwt') {
    throw new Error('No valid JWT authorization header found');
  }
  return auth.token;
}

/**
 * Validate Telegram Mini App initData
 * Implements HMAC-SHA256 signature verification according to Telegram documentation
 */
function validateTelegramInitData(initData, botToken) {
  try {
    // Parse initData parameters
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');
    
    if (!hash) {
      throw new Error('Missing hash parameter in initData');
    }
    
    // Remove hash from parameters for validation
    urlParams.delete('hash');
    
    // Create data-check-string (sorted key=value pairs)
    const dataCheckString = Array.from(urlParams.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');
    
    // Create secret key using HMAC-SHA256 with "WebAppData" constant
    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();
    
    // Calculate expected hash
    const expectedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');
    
    // Timing-safe comparison to prevent timing attacks
    if (!crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(expectedHash, 'hex'))) {
      throw new Error('Invalid initData signature');
    }
    
    // Parse user data
    const userDataStr = urlParams.get('user');
    if (!userDataStr) {
      throw new Error('Missing user data in initData');
    }
    
    const userData = JSON.parse(userDataStr);
    
    // Validate auth_date (should be within reasonable time window)
    const authDate = parseInt(urlParams.get('auth_date'));
    const currentTime = Math.floor(Date.now() / 1000);
    const maxAge = 24 * 60 * 60; // 24 hours
    
    if (currentTime - authDate > maxAge) {
      throw new Error('initData is too old');
    }
    
    return {
      user: userData,
      auth_date: authDate,
      query_id: urlParams.get('query_id'),
      chat_type: urlParams.get('chat_type'),
      chat_instance: urlParams.get('chat_instance')
    };
  } catch (error) {
    throw new Error(`TMA validation failed: ${error.message}`);
  }
}

/**
 * Authentication middleware - verifies JWT tokens and Telegram Mini App initData
 * Supports dual-mode authentication: Bearer JWT and TMA initData
 */
const authMiddleware = async (req, res, next) => {
  try {
    // Development bypass - if user is already set by devBypassMiddleware, skip auth
    if (req.user && req.user.auth_type === 'dev_bypass') {
      console.log('🔧 DEV: Skipping auth middleware - user already set by dev bypass');
      return next();
    }

    // Extract authentication data from request
    let auth;
    try {
      auth = extractAuthFromRequest(req);
    } catch (error) {
      // If no auth header and bypass is enabled, allow through
      if (process.env.BYPASS_AUTH === 'true') {
        console.log('🔧 DEV: No auth header but bypass enabled, allowing request');
        req.user = {
          id: 1,
          username: 'dev_user',
          telegram_id: '123456789',
          auth_type: 'dev_bypass'
        };
        return next();
      }
      throw error;
    }
    
    let user;
    
    if (auth.type === 'jwt') {
      // JWT Authentication Flow
      const decoded = jwtManager.verifyAccessToken(auth.token);
      
      // Get user data (simple query without roles)
      const userResult = await db.query(`
        SELECT id, username, telegram_id, first_name, last_name,
               points, is_blocked, joined_at, last_activity
        FROM users
        WHERE id = $1 AND is_blocked = false
      `, [decoded.sub]);

      if (userResult.rows.length === 0) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'User not found or blocked'
        });
      }

      user = userResult.rows[0];
      console.log(`✅ JWT Auth: User ${user.username} (${user.id}) authenticated`);
      
    } else if (auth.type === 'tma') {
      // Telegram Mini App Authentication Flow
      const botToken = process.env.TELEGRAM_BOT_TOKEN;
      if (!botToken) {
        throw new Error('TELEGRAM_BOT_TOKEN not configured');
      }
      
      // Validate TMA initData signature
      const tmaData = validateTelegramInitData(auth.initData, botToken);
      
      // Find or create user based on Telegram ID (simple query)
      const telegramId = tmaData.user.id.toString();
      let userResult = await db.query(`
        SELECT id, username, telegram_id, first_name, last_name,
               points, is_blocked, joined_at, last_activity
        FROM users
        WHERE telegram_id = $1 AND is_blocked = false
      `, [telegramId]);

      if (userResult.rows.length === 0) {
        // Auto-create new user for TMA authentication
        const username = tmaData.user.username ||
                        `${tmaData.user.first_name}${tmaData.user.last_name ? '_' + tmaData.user.last_name : ''}` ||
                        `user_${telegramId}`;
        
        const insertResult = await db.query(`
          INSERT INTO users (username, telegram_id, first_name, last_name, points, is_blocked, joined_at, last_activity)
          VALUES ($1, $2, $3, $4, 0, false, NOW(), NOW())
          RETURNING id, username, telegram_id, first_name, last_name, points, is_blocked, joined_at, last_activity
        `, [username, telegramId, tmaData.user.first_name, tmaData.user.last_name]);
        
        user = insertResult.rows[0];
        console.log(`✅ TMA Auth: New user created ${user.username} (${user.id})`);
      } else {
        user = userResult.rows[0];
        console.log(`✅ TMA Auth: Existing user ${user.username} (${user.id}) authenticated`);
      }
      
    } else {
      throw new Error('Unsupported authentication type');
    }
    
    // Attach user data to request
    req.user = {
      id: user.id,
      username: user.username,
      telegram_id: user.telegram_id,
      auth_type: auth.type
    };
    
    next();
  } catch (error) {
    console.error('❌ Authentication failed:', error.message);
    
    // Handle specific error types
    if (error.message.includes('expired')) {
      return res.status(401).json({
        error: 'Token Expired',
        message: 'Access token has expired. Please refresh your token.'
      });
    }
    
    if (error.message.includes('TMA validation failed')) {
      return res.status(401).json({
        error: 'Invalid TMA Data',
        message: 'Telegram Mini App authentication failed'
      });
    }
    
    if (error.message.includes('Invalid') || error.message.includes('No valid') || error.message.includes('Unsupported')) {
      return res.status(401).json({
        error: 'Invalid Authentication',
        message: 'Invalid or malformed authentication data'
      });
    }
    
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication failed'
    });
  }
};

/**
 * Role-based authorization middleware
 * Проверяет роли пользователя из базы данных
 * @param {string[]} allowedRoles - Array of role names
 */
const roleMiddleware = (allowedRoles) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Authentication required'
        });
      }

      // Получаем роли пользователя из базы данных
      const userRolesResult = await db.query(`
        SELECT r.name, r.level
        FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = $1 AND ur.is_active = true
          AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
      `, [req.user.id]);

      const userRoles = userRolesResult.rows.map(row => row.name);
      
      // Owner всегда имеет доступ ко всем ресурсам
      if (userRoles.includes('owner')) {
        console.log(`✅ Role check: User ${req.user.username} has owner access`);
        return next();
      }

      // Проверяем пересечение ролей пользователя с разрешенными
      const hasRequiredRole = allowedRoles.some(role => userRoles.includes(role));
      
      if (!hasRequiredRole) {
        console.warn(`⚠️ Role access denied: User ${req.user.username} roles [${userRoles.join(', ')}] not in allowed [${allowedRoles.join(', ')}]`);
        
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Недостаточно прав доступа',
          required_roles: allowedRoles,
          user_roles: userRoles
        });
      }

      console.log(`✅ Role check: User ${req.user.username} has required role [${userRoles.join(', ')}]`);
      next();
    } catch (error) {
      console.error('❌ Role authorization failed:', error);
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Role authorization failed'
      });
    }
  };
};

/**
 * Simplified permission-based authorization middleware
 * В stateless JWT системе разрешения не поддерживаются
 * @param {string} permission - Specific permission (ignored in stateless system)
 */
const permissionMiddleware = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Authentication required'
        });
      }

      // В stateless JWT системе все аутентифицированные пользователи имеют доступ
      console.log(`✅ Permission check: User ${req.user.username} authenticated (stateless system)`);
      next();
    } catch (error) {
      console.error('❌ Permission authorization failed:', error);
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Permission authorization failed'
      });
    }
  };
};

/**
 * Simplified owner-only middleware
 * В stateless JWT системе проверяем по telegram_id из переменных окружения
 */
const ownerOnlyMiddleware = (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    const ownerTelegramId = process.env.OWNER_TELEGRAM_ID;
    const isOwner = ownerTelegramId && req.user.telegram_id === ownerTelegramId;
    
    if (!isOwner) {
      console.warn(`⚠️  Owner access denied: User ${req.user.username} is not owner`);
      
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Owner access required'
      });
    }

    console.log(`✅ Owner check: User ${req.user.username} is owner`);
    next();
  } catch (error) {
    console.error('❌ Owner authorization failed:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Owner authorization failed'
    });
  }
};

/**
 * Simplified self-access middleware
 * @param {string} userIdParam - Parameter name containing user ID (default: 'id')
 */
const selfAccessMiddleware = (userIdParam = 'id') => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Authentication required'
        });
      }

      const targetUserId = parseInt(req.params[userIdParam]);
      const ownerTelegramId = process.env.OWNER_TELEGRAM_ID;
      const isOwner = ownerTelegramId && req.user.telegram_id === ownerTelegramId;
      const isSelf = req.user.id === targetUserId;
      
      if (!isSelf && !isOwner) {
        console.warn(`⚠️  Self-access denied: User ${req.user.username} cannot access user ${targetUserId}`);
        
        return res.status(403).json({
          error: 'Forbidden',
          message: 'You can only access your own data'
        });
      }

      console.log(`✅ Self-access: User ${req.user.username} can access user ${targetUserId}`);
      next();
    } catch (error) {
      console.error('❌ Self-access authorization failed:', error);
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Self-access authorization failed'
      });
    }
  };
};

/**
 * Simplified audit logging middleware
 * В stateless JWT системе логируем только в консоль
 */
const auditMiddleware = async (req, res, next) => {
  try {
    if (req.user) {
      // Логирование в консоль (таблица audit_log не существует)
      console.log(`📝 AUDIT: User ${req.user.username} (${req.user.id}) ${req.method} ${req.path}`, {
        params: req.params,
        query: req.query,
        ip: getClientIP(req),
        user_agent: req.get('User-Agent')
      });
    }
    next();
  } catch (error) {
    console.error('❌ Audit logging failed:', error);
    // Don't block the request if audit logging fails
    next();
  }
};

/**
 * Get client IP address from request
 * Handles various proxy configurations and headers
 */
function getClientIP(req) {
  return req.ip ||
         req.connection.remoteAddress ||
         req.socket.remoteAddress ||
         (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
         req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
         req.headers['x-real-ip'] ||
         req.headers['x-client-ip'] ||
         '127.0.0.1';
}

/**
 * Log security events for audit and monitoring
 * КРИТИЧЕСКИ ВАЖНО: Все события безопасности должны логироваться
 */
async function logSecurityEvent(req, eventType, details = {}) {
  try {
    const clientIP = getClientIP(req);
    const userAgent = req.get('User-Agent') || 'Unknown';
    const timestamp = new Date().toISOString();
    
    // Логирование в консоль для мониторинга
    console.log(`🔒 SECURITY EVENT [${timestamp}]: ${eventType}`, {
      ip: clientIP,
      user_agent: userAgent,
      details
    });
    
    // Сохранение в базу данных (если таблица существует)
    try {
      await db.query(`
        INSERT INTO security_events (event_type, ip_address, user_agent, details, created_at)
        VALUES ($1, $2, $3, $4, NOW())
      `, [eventType, clientIP, userAgent, JSON.stringify(details)]);
    } catch (dbError) {
      // Если таблица не существует, продолжаем работу
      console.warn('⚠️  Security events table not available:', dbError.message);
    }
  } catch (error) {
    console.error('❌ Failed to log security event:', error);
    // Не блокируем выполнение при ошибке логирования
  }
}

module.exports = {
  authMiddleware,
  roleMiddleware,
  permissionMiddleware,
  ownerOnlyMiddleware,
  selfAccessMiddleware,
  auditMiddleware,
  extractTokenFromRequest, // Legacy compatibility
  extractAuthFromRequest, // New dual-mode function
  validateTelegramInitData, // TMA validation function
  getClientIP,
  logSecurityEvent
};