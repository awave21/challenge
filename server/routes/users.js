const express = require('express');
const { query, transaction } = require('../config/database');
const { validateUser, validateQuery } = require('../middleware/validation');
const { roleMiddleware } = require('../middleware/auth');
const telegramNotifications = require('../utils/telegramNotifications');

const router = express.Router();

// GET /api/users - Get all users with pagination and search (admin only)
router.get('/', roleMiddleware(['admin', 'owner']), validateQuery.limit, async (req, res, next) => {
  try {
    const { limit = 10, search } = req.query;
    const offset = req.query.offset ? parseInt(req.query.offset) : 0;
    
    console.log('🔍 Users API called with params:', { limit, offset, search });
    
    let baseQuery = `SELECT id, telegram_id, username, first_name, last_name, points,
                            is_blocked, joined_at, last_activity
                     FROM users`;
    let countQuery = 'SELECT COUNT(*) as total FROM users';
    let queryParams = [];
    let paramIndex = 1;
    
    // Add search functionality
    if (search && search.trim()) {
      const searchTerm = `%${search.trim().toLowerCase()}%`;
      const searchCondition = ` WHERE (
        LOWER(COALESCE(first_name, '')) LIKE $${paramIndex} OR
        LOWER(COALESCE(last_name, '')) LIKE $${paramIndex} OR
        LOWER(COALESCE(username, '')) LIKE $${paramIndex} OR
        CAST(telegram_id AS TEXT) LIKE $${paramIndex}
      )`;
      
      baseQuery += searchCondition;
      countQuery += searchCondition;
      queryParams.push(searchTerm);
      paramIndex++;
    }
    
    baseQuery += ` ORDER BY points DESC, joined_at ASC, id ASC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    queryParams.push(limit, offset);
    
    console.log('🔍 Executing SQL:', baseQuery);
    console.log('🔍 With params:', queryParams);
    
    const result = await query(baseQuery, queryParams);
    
    // For count query, use same search parameters but without limit/offset
    const countParams = search && search.trim() ? [queryParams[0]] : [];
    const countResult = await query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);
    
    res.json({
      users: result.rows,
      pagination: {
        total,
        limit: parseInt(limit),
        offset,
        hasMore: offset + parseInt(limit) < total
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/users/leaderboard - Get user leaderboard
router.get('/leaderboard', validateQuery.limit, async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    
    const result = await query(
      `SELECT id, telegram_id, username, first_name, last_name, points,
              joined_at, last_activity,
              ROW_NUMBER() OVER (ORDER BY points DESC, joined_at ASC, id ASC) as rank
       FROM users
       WHERE is_blocked = false AND points > 0
       ORDER BY points DESC, joined_at ASC, id ASC
       LIMIT $1`,
      [limit]
    );
    
    res.json({
      leaderboard: result.rows
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/users/:id - Get user by ID (admin only)
router.get('/:id', roleMiddleware(['admin', 'owner']), validateUser.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query(
      `SELECT id, telegram_id, username, first_name, last_name, points, 
              is_blocked, joined_at, last_activity 
       FROM users 
       WHERE id = $1`,
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    res.json({
      user: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/users/telegram/:telegramId - Get user by Telegram ID (admin only)
router.get('/telegram/:telegramId', roleMiddleware(['admin', 'owner']), validateUser.telegramId, async (req, res, next) => {
  try {
    const { telegramId } = req.params;
    
    const result = await query(
      `SELECT id, telegram_id, username, first_name, last_name, points, 
              is_blocked, joined_at, last_activity 
       FROM users 
       WHERE telegram_id = $1`,
      [telegramId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    res.json({
      user: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/users - Create new user (admin only)
router.post('/', roleMiddleware(['admin', 'owner']), validateUser.create, async (req, res, next) => {
  try {
    const { telegram_id, username, first_name, last_name } = req.body;
    
    const result = await query(
      `INSERT INTO users (telegram_id, username, first_name, last_name, joined_at, last_activity)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id, telegram_id, username, first_name, last_name, points, 
                 is_blocked, joined_at, last_activity`,
      [telegram_id, username, first_name, last_name]
    );
    
    res.status(201).json({
      message: 'User created successfully',
      user: result.rows[0]
    });
  } catch (error) {
    if (error.code === '23505') { // Unique violation
      return res.status(409).json({
        error: 'Conflict',
        message: 'User with this Telegram ID already exists'
      });
    }
    next(error);
  }
});

// PUT /api/users/:id - Update user (admin only)
router.put('/:id', roleMiddleware(['admin', 'owner']), validateUser.id, validateUser.update, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { username, first_name, last_name } = req.body;
    
    const result = await query(
      `UPDATE users 
       SET username = $2, first_name = $3, last_name = $4, last_activity = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, telegram_id, username, first_name, last_name, points, 
                 is_blocked, joined_at, last_activity`,
      [id, username, first_name, last_name]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    res.json({
      message: 'User updated successfully',
      user: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/users/telegram/:telegramId - Update user by Telegram ID (admin only)
router.put('/telegram/:telegramId', roleMiddleware(['admin', 'owner']), validateUser.telegramId, validateUser.update, async (req, res, next) => {
  try {
    const { telegramId } = req.params;
    const { username, first_name, last_name } = req.body;
    
    const result = await query(
      `UPDATE users 
       SET username = $2, first_name = $3, last_name = $4, last_activity = CURRENT_TIMESTAMP
       WHERE telegram_id = $1
       RETURNING id, telegram_id, username, first_name, last_name, points, 
                 is_blocked, joined_at, last_activity`,
      [telegramId, username, first_name, last_name]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    res.json({
      message: 'User updated successfully',
      user: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/users/:id/points - Update user points (set absolute value) (admin only)
router.patch('/:id/points', roleMiddleware(['admin', 'owner']), validateUser.id, validateUser.updatePoints, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { points } = req.body;
    
    const result = await query(
      `UPDATE users
       SET points = $2, last_activity = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, telegram_id, username, first_name, last_name, points,
                 is_blocked, joined_at, last_activity`,
      [id, points]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    res.json({
      message: 'User points updated successfully',
      user: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/users/:id/points/add - Add points to user (accumulate) (admin only)
router.patch('/:id/points/add', roleMiddleware(['admin', 'owner']), validateUser.id, validateUser.updatePoints, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { points } = req.body;
    
    const result = await query(
      `UPDATE users
       SET points = points + $2, last_activity = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, telegram_id, username, first_name, last_name, points,
                 is_blocked, joined_at, last_activity`,
      [id, points]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    res.json({
      message: 'User points added successfully',
      user: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/users/:id/block - Block user (admin only)
router.post('/:id/block', roleMiddleware(['admin', 'owner']), validateUser.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    // Получаем данные пользователя и активные каналы
    const userResult = await query(
      `SELECT id, telegram_id, username, first_name, last_name, points,
              is_blocked, joined_at, last_activity
       FROM users
       WHERE id = $1`,
      [id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    const user = userResult.rows[0];
    
    // Обновляем статус в БД
    const updateResult = await query(
      `UPDATE users
       SET is_blocked = true, last_activity = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, telegram_id, username, first_name, last_name, points,
                 is_blocked, joined_at, last_activity`,
      [id]
    );
    
    // Получаем активные каналы для блокировки
    const channelsResult = await query(
      'SELECT telegram_id as chat_id FROM telegram_channels WHERE is_active = true'
    );
    
    let telegramResults = [];
    
    // Блокируем пользователя во всех активных каналах
    for (const channel of channelsResult.rows) {
      try {
        const banResult = await telegramNotifications.banChatMember(
          channel.chat_id,
          user.telegram_id
        );
        telegramResults.push({
          chat_id: channel.chat_id,
          success: banResult,
          action: 'ban'
        });
        console.log(`🚫 Web ban user ${user.telegram_id} in chat ${channel.chat_id}: ${banResult ? '✅' : '❌'}`);
      } catch (error) {
        console.error(`❌ Failed to ban user ${user.telegram_id} in chat ${channel.chat_id}:`, error.message);
        telegramResults.push({
          chat_id: channel.chat_id,
          success: false,
          action: 'ban',
          error: error.message
        });
      }
    }
    
    res.json({
      message: 'User blocked successfully',
      user: updateResult.rows[0],
      telegram_actions: telegramResults
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/users/:id/unblock - Unblock user (admin only)
router.post('/:id/unblock', roleMiddleware(['admin', 'owner']), validateUser.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    // Получаем данные пользователя
    const userResult = await query(
      `SELECT id, telegram_id, username, first_name, last_name, points,
              is_blocked, joined_at, last_activity
       FROM users
       WHERE id = $1`,
      [id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    const user = userResult.rows[0];
    
    // Обновляем статус в БД
    const updateResult = await query(
      `UPDATE users
       SET is_blocked = false, last_activity = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, telegram_id, username, first_name, last_name, points,
                 is_blocked, joined_at, last_activity`,
      [id]
    );
    
    // Получаем активные каналы для разблокировки
    const channelsResult = await query(
      'SELECT telegram_id as chat_id FROM telegram_channels WHERE is_active = true'
    );
    
    let telegramResults = [];
    
    // Разблокируем пользователя во всех активных каналах
    for (const channel of channelsResult.rows) {
      try {
        const unbanResult = await telegramNotifications.unbanChatMember(
          channel.chat_id,
          user.telegram_id
        );
        telegramResults.push({
          chat_id: channel.chat_id,
          success: unbanResult,
          action: 'unban'
        });
        console.log(`✅ Web unban user ${user.telegram_id} in chat ${channel.chat_id}: ${unbanResult ? '✅' : '❌'}`);
      } catch (error) {
        console.error(`❌ Failed to unban user ${user.telegram_id} in chat ${channel.chat_id}:`, error.message);
        telegramResults.push({
          chat_id: channel.chat_id,
          success: false,
          action: 'unban',
          error: error.message
        });
      }
    }
    
    res.json({
      message: 'User unblocked successfully',
      user: updateResult.rows[0],
      telegram_actions: telegramResults
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/users/:id - Delete user permanently (admin only)
router.delete('/:id', roleMiddleware(['admin', 'owner']), validateUser.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    // First check if user exists and get their data for the response
    const userCheck = await query(
      `SELECT id, telegram_id, username, first_name, last_name, points,
              is_blocked, joined_at, last_activity
       FROM users
       WHERE id = $1`,
      [id]
    );
    
    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }
    
    const userData = userCheck.rows[0];
    
    // Delete the user (CASCADE will handle related submissions)
    const result = await query(
      `DELETE FROM users WHERE id = $1`,
      [id]
    );
    
    console.log(`🗑️ User deleted: ID ${id}, Telegram ID ${userData.telegram_id}, Username: ${userData.username || 'N/A'}`);
    
    res.json({
      message: 'User deleted successfully',
      deletedUser: {
        id: userData.id,
        telegram_id: userData.telegram_id,
        username: userData.username,
        first_name: userData.first_name,
        last_name: userData.last_name
      }
    });
  } catch (error) {
    console.error('❌ Error deleting user:', error);
    next(error);
  }
});

module.exports = router;