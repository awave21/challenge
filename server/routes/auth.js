const express = require('express');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const jwtManager = require('../utils/jwt');
const { query } = require('../config/database');
const { authMiddleware, logSecurityEvent, getClientIP } = require('../middleware/auth');

const router = express.Router();

/**
 * КРИТИЧЕСКИЕ ENDPOINTS: Аутентификация пользователей
 * Эти endpoints обеспечивают вход в защищенную систему
 * ВНИМАНИЕ: Без этих endpoints система остается полностью открытой
 */

// Rate limiting для защиты от брутфорс атак
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 10, // 10 попыток за 15 минут - разумный лимит для легитимного пользователя
  message: {
    error: 'Too Many Requests',
    message: 'Too many authentication attempts, please try again later',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Кастомный ключ для rate limiting по IP + telegram_id
  keyGenerator: (req) => {
    const clientIP = getClientIP(req);
    const telegramId = req.body.telegram_id || req.body.id || 'unknown';
    return `${clientIP}:${telegramId}`;
  },
  // Защита от дублирующихся запросов (теперь должно быть редко)
  skip: (req) => {
    const now = Date.now();
    const key = `${getClientIP(req)}:${req.body.telegram_id || req.body.id || 'unknown'}`;
    const lastRequest = req.app.locals.lastAuthRequest || {};
    
    // Короткое окно дедупликации - 2 секунды
    if (lastRequest[key] && (now - lastRequest[key]) < 2000) {
      console.log(`Skipping duplicate auth request for ${key}`);
      return true;
    }
    
    if (!req.app.locals.lastAuthRequest) {
      req.app.locals.lastAuthRequest = {};
    }
    req.app.locals.lastAuthRequest[key] = now;
    
    // Очищаем старые записи (старше 15 минут)
    Object.keys(lastRequest).forEach(k => {
      if (now - lastRequest[k] > 900000) {
        delete lastRequest[k];
      }
    });
    
    return false;
  }
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 20, // 20 обновлений токена за 15 минут
  message: {
    error: 'Too Many Requests',
    message: 'Слишком много попыток обновления токена.',
    code: 'REFRESH_RATE_LIMIT'
  },
  // Защита от дублирующихся запросов
  skip: (req) => {
    const now = Date.now();
    const key = `refresh:${req.ip}`;
    const lastRequest = req.app.locals.lastRefreshRequest || {};
    
    // Короткое окно дедупликации - 1 секунда
    if (lastRequest[key] && (now - lastRequest[key]) < 1000) {
      console.log(`Skipping duplicate refresh request for ${req.ip}`);
      return true;
    }
    
    if (!req.app.locals.lastRefreshRequest) {
      req.app.locals.lastRefreshRequest = {};
    }
    req.app.locals.lastRefreshRequest[key] = now;
    
    // Очищаем старые записи (старше 15 минут)
    Object.keys(lastRequest).forEach(k => {
      if (now - lastRequest[k] > 900000) {
        delete lastRequest[k];
      }
    });
    
    return false;
  }
});

/**
 * POST /auth/telegram-miniapp - Нативная авторизация через Telegram Mini App initData
 * КРИТИЧЕСКИ ВАЖНО: Валидация криптографической подписи initData
 */
router.post('/telegram-miniapp', loginLimiter, async (req, res) => {
  const startTime = Date.now();
  
  try {
    const { initData, startParam } = req.body;
    
    // Валидация входных данных
    if (!initData || typeof initData !== 'string') {
      await logSecurityEvent(req, 'miniapp_auth_missing_initdata', {
        has_initdata: !!initData,
        initdata_type: typeof initData
      });
      
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'initData обязателен',
        code: 'MISSING_INITDATA'
      });
    }

    // Проверка заголовка Authorization
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('TMA ')) {
      await logSecurityEvent(req, 'miniapp_auth_invalid_header', {
        auth_header: authHeader ? 'present' : 'missing'
      });
      
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Неверный заголовок авторизации',
        code: 'INVALID_AUTH_HEADER'
      });
    }

    // Валидация initData с криптографической проверкой
    const validationResult = validateTelegramInitData(initData);
    
    if (!validationResult.isValid) {
      await logSecurityEvent(req, 'miniapp_auth_invalid_signature', {
        error: validationResult.error,
        initdata_length: initData.length
      });
      
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: validationResult.error || 'Неверная подпись initData',
        code: 'INVALID_INITDATA_SIGNATURE'
      });
    }

    const { user: telegramUser, authDate } = validationResult;
    
    if (!telegramUser) {
      await logSecurityEvent(req, 'miniapp_auth_no_user_data', {
        auth_date: authDate.toISOString()
      });
      
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Данные пользователя недоступны',
        code: 'NO_USER_DATA'
      });
    }

    // Поиск или создание пользователя
    let user = await findOrCreateUser({
      telegram_id: telegramUser.id,
      username: telegramUser.username,
      first_name: telegramUser.first_name,
      last_name: telegramUser.last_name,
      ip_address: getClientIP(req),
      user_agent: req.get('User-Agent')
    });

    // КРИТИЧЕСКИ ВАЖНО: Синхронизация баллов при авторизации
    // Проверяем, не были ли начислены баллы через webhook после последней авторизации
    await syncUserPointsFromSubmissions(user.id);

    // Получаем роль с наивысшим приоритетом
    user.role = await getUserHighestRole(user.id);

    // Проверка блокировки пользователя
    if (user.is_blocked) {
      await logSecurityEvent(req, 'blocked_user_miniapp_auth_attempt', {
        user_id: user.id,
        telegram_id: user.telegram_id
      });
      
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'Пользователь заблокирован',
        code: 'USER_BLOCKED'
      });
    }

    // Генерация токенов
    const tokenData = await jwtManager.generateTokenPair(user);

    // Обновление активности пользователя (только существующие поля)
    await query(`
      UPDATE users
      SET last_activity = NOW()
      WHERE id = $1
    `, [user.id]);

    // Логирование успешной авторизации
    await logSecurityEvent(req, 'successful_miniapp_auth', {
      user_id: user.id,
      telegram_id: user.telegram_id,
      start_param: startParam,
      response_time: Date.now() - startTime
    });

    // Успешный ответ
    res.json({
      success: true,
      message: 'Успешная авторизация через Telegram Mini App',
      data: {
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        expires_in: tokenData.expires_in,
        token_type: tokenData.token_type,
        user: {
          id: user.id,
          telegram_id: user.telegram_id,
          username: user.username,
          first_name: user.first_name,
          last_name: user.last_name,
          points: user.points,
          joined_at: user.joined_at,
          role: user.role
        }
      }
    });

  } catch (error) {
    console.error('❌ Ошибка авторизации Mini App:', error);
    
    await logSecurityEvent(req, 'miniapp_auth_error', {
      error: error.message,
      stack: error.stack,
      response_time: Date.now() - startTime
    });

    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      message: 'Ошибка авторизации Mini App',
      code: 'MINIAPP_AUTH_ERROR'
    });
  }
});

/**
 * POST /auth/telegram-login - Нативная авторизация через Telegram Login Widget
 * Валидация данных от Telegram и создание сессии
 */
router.post('/telegram-login', loginLimiter, async (req, res) => {
  const startTime = Date.now();
  
  try {
    const { id, first_name, last_name, username, photo_url, auth_date, hash } = req.body;
    
    // Валидация обязательных полей
    if (!id || !auth_date || !hash) {
      await logSecurityEvent(req, 'telegram_login_missing_data', {
        provided_data: { id, first_name, last_name, username, auth_date: !!auth_date, hash: !!hash }
      });
      
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Неполные данные от Telegram',
        code: 'MISSING_TELEGRAM_DATA'
      });
    }

    // Проверка актуальности данных (не старше 24 часов)
    const authDate = new Date(auth_date * 1000);
    const now = new Date();
    const hoursDiff = (now.getTime() - authDate.getTime()) / (1000 * 60 * 60);
    
    if (hoursDiff > 24) {
      await logSecurityEvent(req, 'telegram_login_expired_data', {
        auth_date: authDate.toISOString(),
        hours_diff: hoursDiff
      });
      
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Данные авторизации устарели',
        code: 'EXPIRED_AUTH_DATA'
      });
    }

    // Валидация подписи Telegram
    if (!validateTelegramLoginData(req.body)) {
      await logSecurityEvent(req, 'telegram_login_invalid_signature', {
        telegram_id: id,
        auth_date: authDate.toISOString()
      });
      
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Неверная подпись данных Telegram',
        code: 'INVALID_TELEGRAM_SIGNATURE'
      });
    }

    // Поиск или создание пользователя
    let user = await findOrCreateUser({
      telegram_id: id,
      username,
      first_name,
      last_name,
      ip_address: getClientIP(req),
      user_agent: req.get('User-Agent')
    });

    // КРИТИЧЕСКИ ВАЖНО: Синхронизация баллов при авторизации
    await syncUserPointsFromSubmissions(user.id);

    // Получаем роль с наивысшим приоритетом
    user.role = await getUserHighestRole(user.id);

    // Проверка блокировки пользователя
    if (user.is_blocked) {
      await logSecurityEvent(req, 'blocked_user_telegram_login_attempt', {
        user_id: user.id,
        telegram_id: user.telegram_id
      });
      
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Пользователь заблокирован',
        code: 'USER_BLOCKED'
      });
    }

    // Временная блокировка не поддерживается в текущей схеме
    // (поле locked_until не существует в таблице users)

    // Генерация токенов
    const tokenData = await jwtManager.generateTokenPair(user);

    // Обновление активности пользователя (только существующие поля)
    await query(`
      UPDATE users
      SET last_activity = NOW()
      WHERE id = $1
    `, [user.id]);

    // Логирование успешного входа
    await logSecurityEvent(req, 'successful_telegram_login', {
      user_id: user.id,
      telegram_id: user.telegram_id,
      response_time: Date.now() - startTime
    });

    // Успешный ответ
    res.json({
      success: true,
      message: 'Успешная авторизация через Telegram',
      data: {
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        expires_in: tokenData.expires_in,
        token_type: tokenData.token_type,
        user: {
          id: user.id,
          telegram_id: user.telegram_id,
          username: user.username,
          first_name: user.first_name,
          last_name: user.last_name,
          points: user.points,
          joined_at: user.joined_at,
          role: user.role
        }
      }
    });

  } catch (error) {
    console.error('Ошибка Telegram авторизации:', error);
    
    await logSecurityEvent(req, 'telegram_login_error', {
      telegram_id: req.body.id,
      error: error.message,
      stack: error.stack,
      response_time: Date.now() - startTime
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка авторизации через Telegram',
      code: 'TELEGRAM_LOGIN_ERROR'
    });
  }
});

/**
 * POST /auth/login - Вход в систему
 * Аутентификация пользователя по Telegram ID
 */
router.post('/login', loginLimiter, async (req, res) => {
  const startTime = Date.now();
  
  try {
    const { telegram_id, username, first_name, last_name } = req.body;
    
    // Валидация входных данных
    if (!telegram_id) {
      await logSecurityEvent(req, 'login_missing_telegram_id', {
        provided_data: { username, first_name, last_name }
      });
      
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Telegram ID обязателен',
        code: 'MISSING_TELEGRAM_ID'
      });
    }

    // Проверка формата Telegram ID
    if (!isValidTelegramId(telegram_id)) {
      await logSecurityEvent(req, 'login_invalid_telegram_id', {
        telegram_id: telegram_id
      });
      
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Неверный формат Telegram ID',
        code: 'INVALID_TELEGRAM_ID'
      });
    }

    // Поиск или создание пользователя
    let user = await findOrCreateUser({
      telegram_id,
      username,
      first_name,
      last_name,
      ip_address: getClientIP(req),
      user_agent: req.get('User-Agent')
    });

    // КРИТИЧЕСКИ ВАЖНО: Синхронизация баллов при авторизации
    await syncUserPointsFromSubmissions(user.id);

    // Получаем роль с наивысшим приоритетом
    user.role = await getUserHighestRole(user.id);

    // Проверка блокировки пользователя
    if (user.is_blocked) {
      await logSecurityEvent(req, 'blocked_user_login_attempt', {
        user_id: user.id,
        telegram_id: user.telegram_id
      });
      
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Пользователь заблокирован',
        code: 'USER_BLOCKED'
      });
    }

    // Временная блокировка не поддерживается в текущей схеме
    // (поле locked_until не существует в таблице users)

    // Генерация токенов
    const tokenData = await jwtManager.generateTokenPair(user);

    // Обновление данных пользователя (только существующие поля)
    await query(`
      UPDATE users
      SET last_activity = NOW()
      WHERE id = $1
    `, [user.id]);

    // Логирование успешного входа
    await logSecurityEvent(req, 'successful_login', {
      user_id: user.id,
      telegram_id: user.telegram_id,
      response_time: Date.now() - startTime
    });

    // Успешный ответ
    res.json({
      success: true,
      message: 'Успешная аутентификация',
      data: {
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        expires_in: tokenData.expires_in,
        token_type: tokenData.token_type,
        user: {
          id: user.id,
          telegram_id: user.telegram_id,
          username: user.username,
          first_name: user.first_name,
          last_name: user.last_name,
          points: user.points,
          joined_at: user.joined_at,
          role: user.role
        }
      }
    });

  } catch (error) {
    console.error('Ошибка входа в систему:', error);
    
    await logSecurityEvent(req, 'login_error', {
      telegram_id: req.body.telegram_id,
      error: error.message,
      stack: error.stack,
      response_time: Date.now() - startTime
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка аутентификации',
      code: 'LOGIN_ERROR'
    });
  }
});

/**
 * POST /auth/refresh - Обновление токенов
 * Получение новых токенов по refresh token
 */
router.post('/refresh', refreshLimiter, async (req, res) => {
  const startTime = Date.now();
  
  try {
    const { refresh_token } = req.body;
    
    if (!refresh_token) {
      await logSecurityEvent(req, 'token_refresh_missing_token', {
        response_time: Date.now() - startTime
      });
      
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Refresh token обязателен',
        code: 'MISSING_REFRESH_TOKEN'
      });
    }

    // Обновление токенов
    const tokenData = await jwtManager.refreshTokens(refresh_token);

    await logSecurityEvent(req, 'token_refresh_success', {
      response_time: Date.now() - startTime
    });

    res.json({
      success: true,
      message: 'Токены обновлены',
      data: {
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        expires_in: tokenData.expires_in,
        token_type: tokenData.token_type
      }
    });

  } catch (error) {
    console.error('❌ Ошибка обновления токенов:', error.message);
    
    await logSecurityEvent(req, 'token_refresh_error', {
      error: error.message,
      response_time: Date.now() - startTime
    });

    // Более детальная обработка ошибок refresh токенов
    let statusCode = 401;
    let errorCode = 'REFRESH_ERROR';
    let message = error.message;

    if (error.message.includes('expired')) {
      errorCode = 'REFRESH_TOKEN_EXPIRED';
      message = 'Refresh token истек. Необходимо войти заново.';
    } else if (error.message.includes('Invalid') || error.message.includes('malformed')) {
      errorCode = 'INVALID_REFRESH_TOKEN';
      message = 'Недействительный refresh token. Необходимо войти заново.';
    } else if (error.message.includes('blocked')) {
      statusCode = 403;
      errorCode = 'USER_BLOCKED';
      message = 'Пользователь заблокирован.';
    }

    res.status(statusCode).json({
      error: statusCode === 401 ? 'Unauthorized' : 'Forbidden',
      message,
      code: errorCode
    });
  }
});

/**
 * POST /auth/logout - Выход из системы
 * Отзыв текущего токена
 * ИСПРАВЛЕНО: Убран authMiddleware - logout должен работать даже с невалидным токеном
 */
router.post('/logout', async (req, res) => {
  try {
    // Пытаемся извлечь пользователя из токена, но не требуем его
    let userId = null;
    try {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const decoded = jwtManager.verifyAccessToken(token);
        userId = decoded.sub;
      }
    } catch (tokenError) {
      // Игнорируем ошибки токена - logout должен работать в любом случае
      console.log('Token invalid during logout, continuing anyway');
    }

    // В stateless JWT системе токены не отзываются на сервере
    await logSecurityEvent(req, 'logout_success', {
      user_id: userId
    });

    res.json({
      success: true,
      message: 'Успешный выход из системы'
    });

  } catch (error) {
    console.error('Ошибка выхода из системы:', error);
    
    await logSecurityEvent(req, 'logout_error', {
      user_id: null,
      error: error.message
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка выхода из системы',
      code: 'LOGOUT_ERROR'
    });
  }
});

/**
 * POST /auth/logout-all - Выход из всех сессий
 * Отзыв всех токенов пользователя
 */
router.post('/logout-all', authMiddleware, async (req, res) => {
  try {
    // В stateless JWT системе токены не отзываются на сервере
    await logSecurityEvent(req, 'logout_all_success', {
      user_id: req.user.id,
      revoked_sessions: 0
    });

    res.json({
      success: true,
      message: 'В stateless JWT системе токены не отзываются на сервере',
      data: {
        revoked_sessions: 0
      }
    });

  } catch (error) {
    console.error('Ошибка выхода из всех сессий:', error);
    
    await logSecurityEvent(req, 'logout_all_error', {
      user_id: req.user?.id,
      error: error.message
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка завершения всех сессий',
      code: 'LOGOUT_ALL_ERROR'
    });
  }
});

/**
 * GET /auth/me - Получение информации о текущем пользователе
 * Проверка валидности токена и получение актуальных данных
 */
router.get('/me', authMiddleware, async (req, res) => {
  try {
    // Получение актуальных данных пользователя (включая роль)
    const userResult = await query(`
      SELECT id, telegram_id, username, first_name, last_name, points,
             is_blocked, joined_at, last_activity
      FROM users WHERE id = $1
    `, [req.user.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Пользователь не найден',
        code: 'USER_NOT_FOUND'
      });
    }

    const user = userResult.rows[0];
    
    // Получаем роль с наивысшим приоритетом
    user.role = await getUserHighestRole(user.id);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          telegram_id: user.telegram_id,
          username: user.username,
          first_name: user.first_name,
          last_name: user.last_name,
          points: user.points,
          is_blocked: user.is_blocked,
          joined_at: user.joined_at,
          last_activity: user.last_activity,
          role: user.role
        }
      }
    });

  } catch (error) {
    console.error('Ошибка получения данных пользователя:', error);
    
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка получения данных пользователя',
      code: 'USER_DATA_ERROR'
    });
  }
});

/**
 * GET /auth/sessions - Получение активных сессий пользователя
 * В stateless JWT системе сессии не хранятся на сервере
 */
router.get('/sessions', authMiddleware, async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        sessions: [],
        message: 'В stateless JWT системе сессии не отслеживаются на сервере'
      }
    });

  } catch (error) {
    console.error('Ошибка получения сессий:', error);
    
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Ошибка получения списка сессий',
      code: 'SESSIONS_ERROR'
    });
  }
});

// ============================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================================================

/**
 * Валидация Telegram ID
 */
function isValidTelegramId(telegramId) {
  const id = parseInt(telegramId);
  return !isNaN(id) && id > 0 && id < 10000000000; // Telegram ID до 10 миллиардов
}

/**
 * Поиск или создание пользователя с правильной синхронизацией баллов
 * КРИТИЧЕСКИ ВАЖНО: Сохраняет баллы, начисленные через webhook
 */
async function findOrCreateUser(userData) {
  try {
    // Поиск существующего пользователя
    let userResult = await query(
      'SELECT * FROM users WHERE telegram_id = $1',
      [userData.telegram_id]
    );

    if (userResult.rows.length > 0) {
      // Обновление данных существующего пользователя БЕЗ изменения баллов
      const updateResult = await query(`
        UPDATE users
        SET username = COALESCE($2, username),
            first_name = COALESCE($3, first_name),
            last_name = COALESCE($4, last_name),
            last_activity = NOW()
        WHERE telegram_id = $1
        RETURNING *
      `, [userData.telegram_id, userData.username, userData.first_name, userData.last_name]);
      
      console.log(`✅ User ${userData.telegram_id} updated, points preserved: ${updateResult.rows[0].points}`);
      return updateResult.rows[0];
    } else {
      // Создание нового пользователя с начальными баллами = 0
      const createResult = await query(`
        INSERT INTO users (telegram_id, username, first_name, last_name, points, is_blocked, joined_at, last_activity)
        VALUES ($1, $2, $3, $4, 0, false, NOW(), NOW())
        RETURNING *
      `, [userData.telegram_id, userData.username, userData.first_name, userData.last_name]);
      
      console.log(`✅ New user ${userData.telegram_id} created with 0 points`);
      return createResult.rows[0];
    }
  } catch (error) {
    console.error('Ошибка поиска/создания пользователя:', error);
    throw error;
  }
}

/**
 * Синхронизация баллов пользователя на основе submissions
 * КРИТИЧЕСКИ ВАЖНО: Обеспечивает корректность баллов при авторизации
 */
async function syncUserPointsFromSubmissions(userId) {
  try {
    // Подсчитываем реальную сумму баллов из submissions
    const submissionsResult = await query(`
      SELECT COALESCE(SUM(points_awarded), 0) as total_points
      FROM submissions
      WHERE user_id = $1
    `, [userId]);

    const actualPoints = parseInt(submissionsResult.rows[0].total_points) || 0;

    // Получаем текущие баллы пользователя
    const userResult = await query(
      'SELECT points FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      console.warn(`User ${userId} not found during points sync`);
      return;
    }

    const currentPoints = userResult.rows[0].points || 0;

    // Синхронизируем только если есть расхождение
    if (currentPoints !== actualPoints) {
      await query(
        'UPDATE users SET points = $1 WHERE id = $2',
        [actualPoints, userId]
      );
      
      console.log(`🔄 Points synced for user ${userId}: ${currentPoints} -> ${actualPoints}`);
    } else {
      console.log(`✅ Points already in sync for user ${userId}: ${currentPoints}`);
    }

  } catch (error) {
    console.error(`❌ Error syncing points for user ${userId}:`, error);
    // Не бросаем ошибку, чтобы не нарушить процесс авторизации
  }
}


/**
 * Валидация initData от Telegram Mini App
 * КРИТИЧЕСКИ ВАЖНО: Проверяет криптографическую подпись initData
 * Реализует официальный алгоритм валидации Telegram Mini Apps
 */
function validateTelegramInitData(initData) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      console.error('❌ TELEGRAM_BOT_TOKEN не настроен в переменных окружения');
      return {
        isValid: false,
        error: 'Токен бота не настроен'
      };
    }

    // Парсинг initData
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');
    
    if (!hash) {
      return {
        isValid: false,
        error: 'Отсутствует hash в initData'
      };
    }

    // Удаляем hash из параметров для проверки подписи
    urlParams.delete('hash');
    
    // Создаем строку для проверки подписи (сортированные параметры)
    const dataCheckString = Array.from(urlParams.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

    // Создание секретного ключа согласно документации Telegram
    // secret_key = HMAC_SHA256(bot_token, "WebAppData")
    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();

    // Вычисление подписи
    // signature = HMAC_SHA256(secret_key, data_check_string)
    const signature = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    // Timing-safe сравнение подписей для защиты от timing attacks
    const isValidSignature = crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(hash, 'hex')
    );

    if (!isValidSignature) {
      return {
        isValid: false,
        error: 'Неверная подпись initData'
      };
    }

    // Парсинг данных пользователя
    const authDateParam = urlParams.get('auth_date');
    if (!authDateParam) {
      return {
        isValid: false,
        error: 'Отсутствует auth_date'
      };
    }

    const authDate = new Date(parseInt(authDateParam) * 1000);
    const now = new Date();
    
    // Проверка актуальности данных (не старше 24 часов)
    const hoursDiff = (now.getTime() - authDate.getTime()) / (1000 * 60 * 60);
    if (hoursDiff > 24) {
      return {
        isValid: false,
        error: `Данные устарели (${Math.round(hoursDiff)} часов)`
      };
    }

    // Парсинг данных пользователя
    const userParam = urlParams.get('user');
    if (!userParam) {
      return {
        isValid: false,
        error: 'Отсутствуют данные пользователя'
      };
    }

    let user;
    try {
      user = JSON.parse(userParam);
    } catch (parseError) {
      return {
        isValid: false,
        error: 'Неверный формат данных пользователя'
      };
    }

    // Валидация обязательных полей пользователя
    if (!user.id || typeof user.id !== 'number') {
      return {
        isValid: false,
        error: 'Неверный ID пользователя'
      };
    }

    return {
      isValid: true,
      user: {
        id: user.id,
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        username: user.username || '',
        language_code: user.language_code || 'en',
        is_premium: user.is_premium || false,
        allows_write_to_pm: user.allows_write_to_pm || false
      },
      authDate,
      startParam: urlParams.get('start_param'),
      chatType: urlParams.get('chat_type'),
      chatInstance: urlParams.get('chat_instance')
    };

  } catch (error) {
    console.error('❌ Критическая ошибка валидации initData:', error);
    return {
      isValid: false,
      error: `Системная ошибка валидации: ${error.message}`
    };
  }
}

/**
 * Получение роли с наивысшим приоритетом для пользователя
 * КРИТИЧЕСКИ ВАЖНО: Возвращает роль с максимальным уровнем
 */
async function getUserHighestRole(userId) {
  try {
    const roleResult = await query(`
      SELECT r.name, r.level
      FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = $1 AND ur.is_active = true
      ORDER BY r.level DESC
      LIMIT 1
    `, [userId]);

    if (roleResult.rows.length > 0) {
      return roleResult.rows[0].name;
    }

    // Если нет активных ролей, возвращаем роль по умолчанию
    return 'user';
  } catch (error) {
    console.error(`Error getting highest role for user ${userId}:`, error);
    return 'user'; // Безопасное значение по умолчанию
  }
}

/**
 * Валидация данных Telegram Login Widget
 * КРИТИЧЕСКИ ВАЖНО: Проверяет подлинность данных от Telegram
 */
function validateTelegramLoginData(data) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      console.error('TELEGRAM_BOT_TOKEN не настроен в переменных окружения');
      return false;
    }

    // Извлекаем hash из данных
    const { hash, ...dataToCheck } = data;
    if (!hash) {
      return false;
    }

    // Создаем строку для проверки подписи
    const checkString = Object.keys(dataToCheck)
      .sort()
      .map(key => `${key}=${dataToCheck[key]}`)
      .join('\n');

    // Создаем секретный ключ из токена бота
    const secretKey = crypto.createHash('sha256').update(botToken).digest();

    // Вычисляем HMAC-SHA256
    const hmac = crypto.createHmac('sha256', secretKey).update(checkString).digest('hex');

    // Сравниваем подписи
    return hmac === hash;
  } catch (error) {
    console.error('Ошибка валидации данных Telegram:', error);
    return false;
  }
}

module.exports = router;