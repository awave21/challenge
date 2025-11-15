const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

console.log('🚀 SERVER STARTUP: File loaded with changes');
console.log(`🚀 STARTUP ENV CHECK: NODE_ENV="${process.env.NODE_ENV}", BYPASS_AUTH="${process.env.BYPASS_AUTH}"`);

// PostgreSQL database connection (no mock dependencies)
const db = require('./config/database');

const userRoutes = require('./routes/users');
const challengeRoutes = require('./routes/challenges');
const submissionRoutes = require('./routes/submissions');
const bannedWordRoutes = require('./routes/bannedWords');
const statsRoutes = require('./routes/stats');
const authRoutes = require('./routes/auth');
const rolesRoutes = require('./routes/roles');
const telegramRoutes = require('./routes/telegram');
const moderationRoutes = require('./routes/moderation');
const { rateLimiters, securityHeaders, sanitizeRequest, ownerBypassMiddleware } = require('./middleware/security');
const { authMiddleware, roleMiddleware, permissionMiddleware } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3001;

// Test endpoint to verify routing works
app.get('/test', (req, res) => {
  console.log('🔍 DEBUG: /test endpoint hit');
  res.json({ message: 'Test endpoint works!' });
});

// Trust proxy for nginx reverse proxy
app.set('trust proxy', true);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// Enhanced security headers
app.use(securityHeaders);

// Request sanitization
app.use(sanitizeRequest);

// Enhanced rate limiting (AFTER public endpoints)
app.use('/api/auth', rateLimiters.auth);
app.use('/api/users', rateLimiters.read);
app.use('/api/challenges', rateLimiters.read);
app.use('/api/submissions', rateLimiters.write);
app.use('/api/banned-words', rateLimiters.write);
app.use('/api/stats', rateLimiters.read);
app.use('/api/telegram', rateLimiters.read);
app.use('/api/moderation', rateLimiters.moderation);

// CORS configuration
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:5173',
  'http://localhost:5173',
  'https://challengearsenbot.integration-ai.ru'
];

app.use(cors({
  origin: function (origin, callback) {
    // Разрешаем запросы без origin (например, мобильные приложения)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log(`CORS blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});


// Telegram webhook (public) - должен быть доступен без аутентификации
// ВАЖНО: Размещаем ПЕРЕД всеми middleware аутентификации
app.post('/api/telegram/webhook', rateLimiters.write, async (req, res) => {
  try {
    const update = req.body;
    const signature = req.headers['x-telegram-bot-api-secret-token'];
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!botToken) {
      console.error('TELEGRAM_BOT_TOKEN не настроен');
      return res.status(500).json({ error: 'Bot token not configured' });
    }
    
    // Проверяем подпись (опционально, для безопасности)
    if (process.env.TELEGRAM_WEBHOOK_SECRET && signature) {
      if (signature !== process.env.TELEGRAM_WEBHOOK_SECRET) {
        console.error('Invalid webhook signature');
        return res.status(403).json({ error: 'Invalid signature' });
      }
    }
    
    // Обрабатываем callback queries (нажатия кнопок модерации)
    if (update.callback_query) {
      console.log(`📞 Processing callback query: ${update.callback_query.data}`);
      
      const { handleModerationCallback } = require('./utils/telegramNotifications');
      const result = await handleModerationCallback(update.callback_query);
      
      return res.status(200).json({
        status: 'ok',
        message: 'Callback processed',
        result: result
      });
    }
    
    if (!update.message) {
      return res.status(200).json({ status: 'ok', message: 'No message to process' });
    }
    
    const message = update.message;
    
    // Проверяем, что сообщение отправлено пользователем (не ботом)
    if (!message.from || message.from.is_bot) {
      return res.status(200).json({ status: 'ok', message: 'Message from bot ignored' });
    }
    
    console.log(`📨 Processing message from user ${message.from.id} (${message.from.first_name})`);
    
    // Проверяем, является ли сообщение командой /start
    if (message.text && message.text.trim() === '/start') {
      console.log(`🚀 Processing /start command from user ${message.from.id}`);
      
      // Отправляем приветственное сообщение с кнопкой Web App
      const { sendWelcomeMessage } = require('./utils/telegramNotifications');
      const welcomeSent = await sendWelcomeMessage(message.from.id, message.from.first_name);
      
      if (welcomeSent) {
        console.log(`✅ Welcome message sent to user ${message.from.id}`);
        return res.status(200).json({
          status: 'ok',
          message: 'Welcome message sent',
          user_id: message.from.id
        });
      } else {
        console.error(`❌ Failed to send welcome message to user ${message.from.id}`);
        return res.status(200).json({
          status: 'error',
          message: 'Failed to send welcome message',
          user_id: message.from.id
        });
      }
    }
    
    // Используем транзакцию для обеспечения целостности данных
    const result = await db.transaction(async (client) => {
      // Получаем или создаем пользователя
      const user = await getOrCreateUser(message.from, client);
      
      if (user.is_blocked) {
        console.log(`User ${user.id} is blocked, ignoring message`);
        return { status: 'blocked', user_id: user.id };
      }
      
      // Проверяем сообщение через ProxyAPI (если включена AI модерация)
      let moderationResult = {
        is_spam: false,
        is_advertisement: false,
        contains_banned_words: false,
        severity_score: 0,
        detected_patterns: [],
        recommended_action: 'none',
        bypass_whitelist: false
      };
      
      const aiModerationEnabled = await client.query(
        "SELECT setting_value FROM moderation_settings WHERE setting_key = 'ai_moderation_enabled'"
      );
      
      if (aiModerationEnabled.rows.length > 0 && aiModerationEnabled.rows[0].setting_value === 'true') {
        try {
          // Получаем ProxyAPI токен и модель из базы
          const settingsResult = await client.query(`
            SELECT setting_key, setting_value
            FROM moderation_settings
            WHERE setting_key IN ('proxyapi_token', 'ai_moderation_model')
          `);
          
          const settings = {};
          settingsResult.rows.forEach(row => {
            settings[row.setting_key] = row.setting_value;
          });
          
          const proxyApiToken = settings.proxyapi_token;
          const selectedModel = settings.ai_moderation_model;
          
          if (!proxyApiToken) {
            throw new Error('ProxyAPI token not configured in settings');
          }
          
          if (!selectedModel) {
            throw new Error('AI moderation model not selected in settings');
          }
          
          console.log(`🤖 Using AI model for moderation: ${selectedModel}`);
          
          const ProxyApiDetector = require('./utils/proxyApiDetector');
          const proxyApi = new ProxyApiDetector(proxyApiToken);
          
          const aiResult = await proxyApi.analyzeMessage(message.text || '[non-text message]', selectedModel, async (logData) => {
              // Логируем использование API
              await client.query(`
                INSERT INTO api_usage_logs
                (provider, endpoint, request_data, response_data, tokens_used, cost_usd, success, error_message, processing_time_ms)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
              `, [
                logData.provider,
                logData.endpoint,
                JSON.stringify(logData.request_data),
                JSON.stringify(logData.response_data),
                logData.tokens_used || 0,
                logData.cost_usd || 0,
                logData.success,
                logData.error_message || null,
                logData.processing_time_ms || 0
              ]);
            });
            
            // Используем только результаты AI
            if (aiResult.isSpam || aiResult.isAdvertisement || aiResult.containsBannedWords) {
              moderationResult.is_spam = aiResult.isSpam;
              moderationResult.is_advertisement = aiResult.isAdvertisement;
              moderationResult.contains_banned_words = aiResult.containsBannedWords;
              moderationResult.severity_score = aiResult.severity || 0;
              moderationResult.detected_patterns = aiResult.reasons || ['нарушение правил сообщества'];
              moderationResult.recommended_action = aiResult.recommendedAction || 'none';
              moderationResult.ai_analysis = {
                model: selectedModel,
                confidence: aiResult.confidence,
                tokens_used: aiResult.tokensUsed
              };
            }
        } catch (aiError) {
          console.warn('AI moderation failed:', aiError.message);
          // При ошибке AI - пропускаем сообщение без модерации
        }
      }
      
      console.log(`🔍 Moderation check result:`, moderationResult);
      
      // Сохраняем результат анализа сообщения (включая AI анализ)
      await client.query(`
        INSERT INTO analyzed_messages
        (telegram_id, username, message_text, is_spam, is_advertisement, contains_banned_words,
         detected_patterns, severity_score, recommended_action, ai_model_used, ai_confidence,
         tokens_used, analysis_timestamp)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP)
      `, [
        message.from.id,
        message.from.username || null,
        message.text || '[non-text message]',
        moderationResult.is_spam || false,
        moderationResult.is_advertisement || false,
        moderationResult.contains_banned_words || false,
        JSON.stringify(moderationResult.detected_patterns || []),
        moderationResult.severity_score || 0,
        moderationResult.recommended_action || 'none',
        moderationResult.ai_analysis?.model || null,
        moderationResult.ai_analysis?.confidence || null,
        moderationResult.ai_analysis?.tokens_used || null
      ]);

      // Если обнаружен спам или реклама
      if (moderationResult.is_spam || moderationResult.is_advertisement || moderationResult.contains_banned_words) {
        // Записываем нарушение
        const violationType = moderationResult.contains_banned_words ? 'banned_word' :
                             moderationResult.is_advertisement ? 'advertisement' : 'spam';
        
        const violationResult = await client.query(`
          INSERT INTO moderation_violations
          (telegram_id, username, violation_type, message_text, detected_patterns, severity, auto_action, admin_notified, chat_id, message_id, recommended_action)
          VALUES ($1, $2, $3, $4, $5, $6, $7, false, $8, $9, $10)
          RETURNING id
        `, [
          message.from.id,
          message.from.username || null,
          violationType,
          message.text || '[non-text message]',
          moderationResult.detected_patterns || [],
          moderationResult.severity_score,
          moderationResult.recommended_action !== 'none',
          message.chat?.id || null,
          message.message_id || null,
          moderationResult.recommended_action
        ]);
        
        const violationId = violationResult.rows[0].id;
        
        // Если рекомендуется автоматическое действие и не в белом списке
        if (moderationResult.recommended_action !== 'none' && !moderationResult.bypass_whitelist) {
          // Получаем настройки модерации для автоматических действий
          const settingsResult = await client.query(`
            SELECT setting_key, setting_value
            FROM moderation_settings
            WHERE setting_key IN (
              'auto_moderation_enabled', 'auto_delete_messages', 'auto_mute_users',
              'auto_mute_duration_minutes', 'auto_action_severity_threshold',
              'send_user_warnings', 'warning_message_template'
            )
          `);
          
          const moderationSettings = {};
          settingsResult.rows.forEach(row => {
            let value = row.setting_value;
            if (value === 'true') value = true;
            else if (value === 'false') value = false;
            else if (!isNaN(value)) value = parseInt(value);
            moderationSettings[row.setting_key] = value;
          });
          
          // Проверяем, нужна ли автоматическая модерация
          const autoThreshold = moderationSettings.auto_action_severity_threshold || 7;
          
          if (moderationResult.severity_score >= autoThreshold) {
            // Серьезность >= порога - выполняем автоматическую модерацию
            console.log(`🤖 Severity ${moderationResult.severity_score} >= threshold ${autoThreshold} - performing automatic moderation`);
            
            const { sendModerationAlert } = require('./utils/telegramNotifications');
            const telegramNotifications = require('./utils/telegramNotifications');
            
            let autoModerationResult = await telegramNotifications.performAutomaticModeration({
              user: {
                id: message.from.id,
                first_name: message.from.first_name,
                last_name: message.from.last_name,
                username: message.from.username
              },
              message: {
                id: message.message_id,
                text: message.text,
                chat_id: message.chat?.id
              },
              violation: {
                id: violationId,
                type: violationType,
                patterns: moderationResult.detected_patterns,
                severity: moderationResult.severity_score,
                recommended_action: moderationResult.recommended_action
              }
            }, moderationSettings);
            
            // Логируем результаты автоматической модерации
            if (autoModerationResult.success) {
              console.log(`✅ Automatic moderation completed for violation ${violationId}:`, autoModerationResult.actions);
              
              // Обновляем запись нарушения с информацией об автоматических действиях
              await client.query(`
                UPDATE moderation_violations
                SET auto_actions_taken = $1, auto_action_at = CURRENT_TIMESTAMP
                WHERE id = $2
              `, [JSON.stringify(autoModerationResult.actions), violationId]);
              
              // Добавляем в очередь со статусом auto_handled для отслеживания
              await client.query(`
                INSERT INTO moderation_queue
                (telegram_id, username, message_id, chat_id, message_text, detected_issues, priority, status, violation_id, reviewed_at, admin_comment)
                VALUES ($1, $2, $3, $4, $5, $6, $7, 'auto_handled', $8, CURRENT_TIMESTAMP, $9)
              `, [
                message.from.id,
                message.from.username || null,
                message.message_id,
                message.chat.id,
                message.text || '[non-text message]',
                moderationResult.detected_patterns,
                3, // Высокий приоритет для автоматических действий
                violationId,
                `Автоматически обработано: ${autoModerationResult.actions.map(a => a.type).join(', ')}`
              ]);
              
              // Автоматические действия выполнены - НЕ отправляем уведомление админу
              console.log(`🔇 No admin notification - handled automatically`);
            } else {
              console.error(`❌ Automatic moderation failed for violation ${violationId}:`, autoModerationResult.error);
              
              // Автоматическая модерация не сработала - отправляем админу
              await sendModerationNotification(message, moderationResult, violationId);
              console.log(`📨 Admin notification sent due to automatic moderation failure`);
            }
          } else {
            // Серьезность < порога - ручная модерация
            console.log(`👤 Severity ${moderationResult.severity_score} < threshold ${autoThreshold} - manual moderation required`);
            
            // Добавляем в очередь на ручную проверку
            await client.query(`
              INSERT INTO moderation_queue
              (telegram_id, username, message_id, chat_id, message_text, detected_issues, priority, status, violation_id)
              VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8)
            `, [
              message.from.id,
              message.from.username || null,
              message.message_id,
              message.chat.id,
              message.text || '[non-text message]',
              moderationResult.detected_patterns,
              moderationResult.severity_score >= 6 ? 3 : 2,
              violationId
            ]);
            
            // Отправляем уведомление админу для ручной модерации
            await sendModerationNotification(message, moderationResult, violationId);
            console.log(`📨 Admin notification sent for manual review (violation_id: ${violationId})`);
          }
          
          // ВАЖНО: При нарушении НЕ обрабатываем хештеги - возвращаемся сразу
          return {
            status: 'moderated',
            user_id: user.id,
            violation_id: violationId,
            moderation_result: moderationResult,
            auto_moderation_result: typeof autoModerationResult !== 'undefined' ? autoModerationResult : null,
            action_taken: moderationResult.recommended_action,
            message: 'Message flagged by moderation system'
          };
        }
        
        // Если нарушение есть, но действие не требуется - все равно не обрабатываем хештеги
        return {
          status: 'violation_recorded',
          user_id: user.id,
          violation_id: violationId,
          moderation_result: moderationResult,
          message: 'Violation recorded but no action required'
        };
      }
      
      // Если сообщение прошло модерацию, обрабатываем хештеги
      const hashtags = extractHashtags(message.text);
      
      if (hashtags.length === 0) {
        return {
          status: 'processed',
          user_id: user.id,
          moderation_result: moderationResult,
          message: 'No hashtags found'
        };
      }
      
      console.log(`📨 Found hashtags: ${hashtags.join(', ')}`);
      
      // Обрабатываем хештеги и начисляем баллы
      const submissions = await processHashtags(user, hashtags, message.text || '', client);
      
      return {
        status: 'processed',
        user_id: user.id,
        moderation_result: moderationResult,
        hashtags_processed: hashtags.length,
        submissions_created: submissions.length,
        total_points_awarded: submissions.reduce((sum, sub) => sum + sub.points_awarded, 0),
        submissions: submissions
      };
    });
    
    console.log(`✅ Webhook processed successfully:`, result);
    res.status(200).json(result);
    
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'production' ? 'Something went wrong' : error.message
    });
  }
});

/**
 * Функция для отправки уведомления админу о подозрительном сообщении
 */
async function sendModerationNotification(message, moderationResult, violationId) {
  try {
    const { sendModerationAlert } = require('./utils/telegramNotifications');
    
    await sendModerationAlert({
      user: {
        id: message.from.id,
        first_name: message.from.first_name,
        last_name: message.from.last_name,
        username: message.from.username
      },
      message: {
        id: message.message_id,
        text: message.text,
        chat_id: message.chat?.id
      },
      violation: {
        id: violationId,
        type: moderationResult.contains_banned_words ? 'banned_word' :
              moderationResult.is_advertisement ? 'advertisement' : 'spam',
        patterns: moderationResult.detected_patterns,
        severity: moderationResult.severity_score,
        recommended_action: moderationResult.recommended_action
      }
    });
    
    console.log(`✅ Admin notification sent successfully for violation ${violationId}`);
  } catch (error) {
    console.error('Error sending moderation notification:', error);
  }
}

/**
 * Функция для извлечения хештегов из текста сообщения
 */
function extractHashtags(text) {
  if (!text || typeof text !== 'string') return [];
  
  // Ограничиваем длину текста для предотвращения DoS атак
  if (text.length > 4096) {
    text = text.substring(0, 4096);
  }
  
  // Регулярное выражение для поиска хештегов (минимум 2 символа после #)
  const hashtagRegex = /#[a-zA-Zа-яА-Я0-9_]{2,50}/g;
  const hashtags = text.match(hashtagRegex);
  
  if (!hashtags) return [];
  
  // Ограничиваем количество хештегов в одном сообщении
  const limitedHashtags = hashtags.slice(0, 10);
  
  return limitedHashtags.map(tag => tag.toLowerCase());
}

/**
 * Функция для создания или получения пользователя
 */
async function getOrCreateUser(telegramUser, client) {
  // Проверяем, существует ли пользователь
  let userResult = await client.query(
    'SELECT id, is_blocked FROM users WHERE telegram_id = $1',
    [telegramUser.id]
  );
  
  if (userResult.rows.length > 0) {
    return userResult.rows[0];
  }
  
  // Создаем нового пользователя
  const insertResult = await client.query(
    `INSERT INTO users (telegram_id, username, first_name, last_name, points, is_blocked, joined_at, last_activity)
     VALUES ($1, $2, $3, $4, 0, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     RETURNING id, is_blocked`,
    [
      telegramUser.id,
      telegramUser.username || null,
      telegramUser.first_name || null,
      telegramUser.last_name || null
    ]
  );
  
  const newUser = insertResult.rows[0];
  
  // Автоматически назначаем роль 'user' новому пользователю
  try {
    await client.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by, assigned_at, is_active)
       VALUES ($1, 3, 1, NOW(), true)`,
      [newUser.id]
    );
    console.log(`✅ Assigned default 'user' role to new user ${newUser.id}`);
  } catch (roleError) {
    console.error(`⚠️ Failed to assign default role to user ${newUser.id}:`, roleError);
  }
  
  return newUser;
}

/**
 * Функция для обработки хештегов и начисления баллов
 */
async function processHashtags(user, hashtags, messageText, client) {
  if (!hashtags || hashtags.length === 0) return [];
  if (!user || !user.id) return [];
  if (!messageText || typeof messageText !== 'string') return [];
  
  // Удаляем дубликаты хештегов из одного сообщения
  const uniqueHashtags = [...new Set(hashtags)];
  
  // Дополнительная валидация хештегов
  const validHashtags = uniqueHashtags.filter(hashtag => {
    return typeof hashtag === 'string' &&
           hashtag.startsWith('#') &&
           hashtag.length >= 3 &&
           hashtag.length <= 51 &&
           /^#[a-zA-Zа-яА-Я0-9_]+$/.test(hashtag);
  });
  
  if (validHashtags.length === 0) return [];
  
  const processedSubmissions = [];
  
  for (const hashtag of validHashtags) {
    // Ищем активный и опубликованный челлендж с данным хештегом (нечувствительно к регистру)
    const challengeResult = await client.query(
      'SELECT id, points FROM challenges WHERE LOWER(hashtag) = LOWER($1) AND is_active = true AND is_published = true',
      [hashtag]
    );
    
    if (challengeResult.rows.length === 0) {
      console.log(`No active challenge found for hashtag: ${hashtag}`);
      continue;
    }
    
    const challenge = challengeResult.rows[0];
    
    // Проверяем, не отправлял ли пользователь уже заявку на этот челлендж
    const existingSubmission = await client.query(
      'SELECT id FROM submissions WHERE user_id = $1 AND challenge_id = $2',
      [user.id, challenge.id]
    );
    
    if (existingSubmission.rows.length > 0) {
      console.log(`User ${user.id} already submitted for challenge ${challenge.id}`);
      continue;
    }
    
    // Создаем новую заявку
    const submissionResult = await client.query(
      `INSERT INTO submissions (user_id, challenge_id, message_text, hashtags, points_awarded, submitted_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       RETURNING id, points_awarded`,
      [user.id, challenge.id, messageText, hashtag, challenge.points]
    );
    
    // Начисляем баллы пользователю
    await client.query(
      'UPDATE users SET points = points + $1, last_activity = CURRENT_TIMESTAMP WHERE id = $2',
      [challenge.points, user.id]
    );
    
    processedSubmissions.push({
      submission_id: submissionResult.rows[0].id,
      challenge_id: challenge.id,
      hashtag: hashtag,
      points_awarded: challenge.points
    });
    
    console.log(`✅ User ${user.id} earned ${challenge.points} points for hashtag ${hashtag} (challenge: ${challenge.id})`);
  }
  
  return processedSubmissions;
}


// Authentication routes (public) - with owner bypass
app.use('/api/auth', ownerBypassMiddleware, authRoutes);

// Public moderation testing endpoints (no auth required)
app.post('/api/moderation/check-message-hybrid', rateLimiters.read, async (req, res) => {
  try {
    const { message_text, use_external_apis = false } = req.body;

    if (!message_text) {
      return res.status(400).json({ error: 'message_text обязателен' });
    }

    const ImprovedHybridSpamDetector = require('./utils/improvedHybridDetector');
    
    // Создаем экземпляр детектора
    const hybridDetector = new ImprovedHybridSpamDetector({
      huggingface_key: process.env.HUGGINGFACE_API_KEY,
      openai_key: process.env.OPENAI_API_KEY,
      yandex_key: process.env.YANDEX_API_KEY,
      yandex_folder: process.env.YANDEX_FOLDER_ID,
      enabled_detectors: (process.env.ENABLED_DETECTORS || 'rule_based').split(',')
    });

    // Обновляем конфигурацию детектора на основе запроса
    if (use_external_apis) {
      const enabledDetectors = [];
      if (process.env.HUGGINGFACE_API_KEY) enabledDetectors.push('huggingface');
      if (process.env.OPENAI_API_KEY) enabledDetectors.push('openai');
      if (process.env.YANDEX_API_KEY) enabledDetectors.push('yandex');
      enabledDetectors.push('rule_based'); // Всегда включен
      
      hybridDetector.updateConfig({ enabled_detectors: enabledDetectors });
    }

    const result = await hybridDetector.checkSpam(message_text);
    res.json(result);
  } catch (error) {
    console.error('Error checking message with hybrid detector:', error);
    res.status(500).json({ error: 'Ошибка проверки сообщения гибридным детектором' });
  }
});

app.get('/api/moderation/detector-stats', rateLimiters.read, async (req, res) => {
  try {
    const ImprovedHybridSpamDetector = require('./utils/improvedHybridDetector');
    
    const hybridDetector = new ImprovedHybridSpamDetector({
      huggingface_key: process.env.HUGGINGFACE_API_KEY,
      openai_key: process.env.OPENAI_API_KEY,
      yandex_key: process.env.YANDEX_API_KEY,
      yandex_folder: process.env.YANDEX_FOLDER_ID,
      enabled_detectors: (process.env.ENABLED_DETECTORS || 'rule_based').split(',')
    });
    
    const stats = hybridDetector.getStats();
    
    // Добавляем информацию о доступности API ключей
    const apiStatus = {
      huggingface: !!process.env.HUGGINGFACE_API_KEY,
      openai: !!process.env.OPENAI_API_KEY,
      yandex: !!process.env.YANDEX_API_KEY && !!process.env.YANDEX_FOLDER_ID,
      rule_based: true // Всегда доступен
    };

    res.json({
      ...stats,
      api_keys_configured: apiStatus,
      recommendations: [
        'rule_based - Бесплатно, работает локально',
        'huggingface - Бесплатно до 30k запросов/месяц',
        'openai - $0.002 за 1K токенов, очень точный',
        'yandex - Российский сервис, есть бесплатный лимит'
      ]
    });
  } catch (error) {
    console.error('Error getting detector stats:', error);
    res.status(500).json({ error: 'Ошибка получения статистики детекторов' });
  }
});

// Public moderation token validation endpoint (no auth required)
app.post('/api/moderation/api-tokens/validate', rateLimiters.read, async (req, res) => {
  try {
    const { provider, token } = req.body;

    if (!provider || !token) {
      return res.status(400).json({ error: 'provider и token обязательны' });
    }

    let validationResult = {
      is_valid: false,
      provider,
      error_message: null,
      quota_info: null
    };

    // Тестируем соединение с ProxyAPI OpenRouter
    if (provider === 'proxyapi') {
      try {
        const response = await fetch('https://openai.api.proxyapi.ru/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'anthropic/claude-sonnet-4-20250514',
            messages: [{ role: 'user', content: 'test validation' }],
            max_tokens: 5
          })
        });

        if (response.ok) {
          validationResult.is_valid = true;
          // Можно добавить информацию о квотах из заголовков
        } else {
          const errorText = await response.text();
          validationResult.error_message = `ProxyAPI error: ${response.status} - ${errorText}`;
        }
      } catch (error) {
        validationResult.error_message = `Connection error: ${error.message}`;
      }
    }

    res.json(validationResult);
  } catch (error) {
    console.error('Error validating API token:', error);
    res.status(500).json({ error: 'Ошибка валидации API токена' });
  }
});

// Protected API routes with authentication and authorization
app.use('/api/users', authMiddleware, userRoutes); // Убираем ограничение роли - пользователи могут читать лидерборд
app.use('/api/challenges', authMiddleware, challengeRoutes); // Убираем ограничение роли - пользователи могут читать задания
app.use('/api/submissions', authMiddleware, submissionRoutes);
app.use('/api/banned-words', authMiddleware, roleMiddleware(['admin', 'owner']), bannedWordRoutes);
app.use('/api/stats', authMiddleware, statsRoutes);
app.use('/api/roles', authMiddleware, roleMiddleware(['admin', 'owner']), rolesRoutes);
app.use('/api/telegram', authMiddleware, roleMiddleware(['admin', 'owner']), telegramRoutes);
app.use('/api/moderation', authMiddleware, roleMiddleware(['admin', 'owner']), moderationRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Validation Error',
      details: err.details?.map(detail => detail.message) || [err.message]
    });
  }
  
  if (err.code === '23505') { // PostgreSQL unique violation
    return res.status(409).json({
      error: 'Conflict',
      message: 'Resource already exists'
    });
  }
  
  if (err.code === '23503') { // PostgreSQL foreign key violation
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Referenced resource does not exist'
    });
  }
  
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'production' ? 'Something went wrong' : err.message
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'The requested resource was not found'
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  const challengeScheduler = require('./utils/challengeScheduler');
  challengeScheduler.stop();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  const challengeScheduler = require('./utils/challengeScheduler');
  challengeScheduler.stop();
  process.exit(0);
});

// Test PostgreSQL database connection before starting server
console.log('🔧 Using PostgreSQL database');
db.testConnection()
  .then(() => {
    console.log('✅ PostgreSQL database connection successful');
    
    // Запускаем планировщик публикации заданий
    const challengeScheduler = require('./utils/challengeScheduler');
    challengeScheduler.start();
    console.log('⏰ Challenge scheduler started');
    
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log('Database: PostgreSQL');
    });
  })
  .catch((error) => {
    console.error('❌ PostgreSQL database connection failed:', error.message);
    console.error('💡 Ensure PostgreSQL is running and credentials are correct in .env file');
    process.exit(1);
  });

module.exports = app;