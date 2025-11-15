const express = require('express');
const router = express.Router();
const { query, transaction } = require('../config/database');
const crypto = require('crypto');
const { spamDetector } = require('./moderation');

/**
 * GET /api/telegram/status - Получить статус Telegram бота
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.get('/status', async (req, res) => {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!botToken) {
      return res.json({
        isConnected: false,
        error: 'TELEGRAM_BOT_TOKEN не настроен'
      });
    }

    // Проверяем соединение с Telegram API
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
    const data = await response.json();

    if (!data.ok) {
      return res.json({
        isConnected: false,
        error: data.description || 'Ошибка подключения к Telegram API'
      });
    }

    res.json({
      isConnected: true,
      botInfo: {
        id: data.result.id,
        username: data.result.username,
        first_name: data.result.first_name,
        can_join_groups: data.result.can_join_groups,
        can_read_all_group_messages: data.result.can_read_all_group_messages,
        supports_inline_queries: data.result.supports_inline_queries
      }
    });
  } catch (error) {
    console.error('Telegram status check error:', error);
    res.json({
      isConnected: false,
      error: 'Ошибка проверки статуса бота'
    });
  }
});

/**
 * GET /api/telegram/channels - Получить список каналов из базы данных
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.get('/channels', async (req, res) => {
  try {
    const result = await query(`
      SELECT
        telegram_id as id,
        title,
        username,
        type,
        member_count,
        description,
        is_active,
        added_at,
        last_activity
      FROM telegram_channels
      WHERE is_active = true
      ORDER BY added_at DESC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching channels:', error);
    res.status(500).json({ error: 'Ошибка получения каналов' });
  }
});

/**
 * POST /api/telegram/channels - Добавить или обновить канал
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.post('/channels', async (req, res) => {
  try {
    const { telegram_id, title, username, type, member_count, description } = req.body;

    if (!telegram_id || !title || !type) {
      return res.status(400).json({ error: 'Обязательные поля: telegram_id, title, type' });
    }

    // Проверяем, существует ли канал
    const existingChannel = await query(
      'SELECT id FROM telegram_channels WHERE telegram_id = $1',
      [telegram_id]
    );

    if (existingChannel.rows.length > 0) {
      // Обновляем существующий канал
      await query(`
        UPDATE telegram_channels
        SET title = $2, username = $3, type = $4, member_count = $5,
            description = $6, last_activity = CURRENT_TIMESTAMP, is_active = true
        WHERE telegram_id = $1
      `, [telegram_id, title, username, type, member_count, description]);
    } else {
      // Добавляем новый канал
      await query(`
        INSERT INTO telegram_channels
        (telegram_id, title, username, type, member_count, description, is_active, added_at, last_activity)
        VALUES ($1, $2, $3, $4, $5, $6, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `, [telegram_id, title, username, type, member_count, description]);
    }

    res.json({ success: true, message: 'Канал успешно добавлен/обновлен' });
  } catch (error) {
    console.error('Error saving channel:', error);
    res.status(500).json({ error: 'Ошибка сохранения канала' });
  }
});


/**
 * GET /api/telegram/channels/info/:username - Получить информацию о канале по username
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.get('/channels/info/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const botToken = process.env.TELEGRAM_BOT_TOKEN;

    if (!botToken) {
      return res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN не настроен' });
    }

    // Убираем @ если есть
    const cleanUsername = username.startsWith('@') ? username.slice(1) : username;

    // Получаем информацию о канале
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=@${cleanUsername}`);
    const data = await response.json();

    if (!data.ok) {
      return res.status(400).json({ error: data.description || 'Канал не найден' });
    }

    const chat = data.result;

    // Получаем количество участников
    let memberCount = null;
    try {
      const memberResponse = await fetch(`https://api.telegram.org/bot${botToken}/getChatMemberCount?chat_id=${chat.id}`);
      const memberData = await memberResponse.json();
      if (memberData.ok) {
        memberCount = memberData.result;
      }
    } catch (error) {
      console.warn(`Failed to get member count for ${cleanUsername}:`, error.message);
    }

    const channelInfo = {
      id: chat.id,
      title: chat.title,
      username: chat.username || null,
      type: chat.type,
      member_count: memberCount,
      description: chat.description || null
    };

    res.json(channelInfo);
  } catch (error) {
    console.error('Error getting channel info:', error);
    res.status(500).json({ error: 'Ошибка получения информации о канале' });
  }
});

/**
 * DELETE /api/telegram/channels/:id - Деактивировать канал
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.delete('/channels/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await query(
      'UPDATE telegram_channels SET is_active = false WHERE telegram_id = $1',
      [id]
    );

    res.json({ success: true, message: 'Канал деактивирован' });
  } catch (error) {
    console.error('Error deactivating channel:', error);
    res.status(500).json({ error: 'Ошибка деактивации канала' });
  }
});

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
  const hashtagRegex = /#[a-zA-Zа-яА-Я0-9_]{2,}/g;
  const hashtags = text.match(hashtagRegex);
  
  if (!hashtags) return [];
  
  // Фильтруем хештеги по длине (не более 50 символов включая #)
  const validHashtags = hashtags.filter(tag => tag.length < 51);
  
  // Ограничиваем количество хештегов в одном сообщении
  const limitedHashtags = validHashtags.slice(0, 10);
  
  return limitedHashtags.map(tag => tag.toLowerCase());
}

/**
 * Функция для проверки подписи webhook от Telegram
 */
function verifyTelegramWebhook(body, signature, botToken) {
  if (!signature || !botToken) return false;
  
  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();
    
  const hash = crypto
    .createHmac('sha256', secretKey)
    .update(JSON.stringify(body))
    .digest('hex');
    
  return hash === signature;
}

/**
 * Функция для отправки уведомления администратору в Telegram
 */
async function sendAdminNotification(messageData, moderationResult) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      console.error('TELEGRAM_BOT_TOKEN не настроен для отправки уведомлений');
      return false;
    }

    // Получаем chat_id администратора из настроек
    const adminChatResult = await query(
      'SELECT setting_value FROM moderation_settings WHERE setting_key = $1',
      ['admin_telegram_id']
    );

    let adminChatId = adminChatResult.rows[0]?.setting_value;
    
    // Если не настроен в БД, пробуем переменную окружения
    if (!adminChatId) {
      adminChatId = process.env.ADMIN_TELEGRAM_CHAT_ID;
    }

    if (!adminChatId) {
      console.warn('Admin chat ID не настроен. Уведомление не отправлено.');
      return false;
    }

    const {
      telegram_id, username, first_name, message_text,
      violation_id, violation_type, detected_issues,
      severity, recommended_action
    } = messageData;

    const severityEmoji = {
      1: '⚠️',
      2: '🚨',
      3: '🔴'
    };

    const actionEmoji = {
      'warning': '⚠️',
      'mute': '🔇',
      'review': '👀',
      'ban': '🚫',
      'none': '✅'
    };

    const violationTypeLabels = {
      'spam': 'Спам',
      'advertisement': 'Реклама',
      'banned_word': 'Запрещенные слова',
      'suspicious': 'Подозрительное содержимое'
    };

    const notificationText = `${severityEmoji[severity] || '⚠️'} *Обнаружено нарушение*

👤 *Пользователь:* ${first_name || 'Неизвестно'} ${username ? `(@${username})` : ''}
🆔 *Telegram ID:* \`${telegram_id}\`
🏷️ *Тип нарушения:* ${violationTypeLabels[violation_type] || violation_type}
📊 *Серьезность:* ${severity}/3
⚠️ *Рекомендация:* ${actionEmoji[recommended_action] || '❓'} ${recommended_action}

📝 *Сообщение:*
\`\`\`
${message_text.length > 200 ? message_text.substring(0, 200) + '...' : message_text}
\`\`\`

🔍 *Обнаруженные проблемы:*
${detected_issues && detected_issues.length > 0 ? detected_issues.map(p => `• ${p}`).join('\n') : 'Нет'}

🆔 *ID нарушения:* \`${violation_id}\`
⏰ *Время:* ${new Date().toLocaleString('ru-RU')}`;

    const keyboard = {
      inline_keyboard: [
        [
          { text: '✅ Одобрить', callback_data: `approve_${violation_id}` },
          { text: '❌ Отклонить', callback_data: `reject_${violation_id}` }
        ],
        [
          { text: '🔇 Мут (1ч)', callback_data: `mute_${violation_id}_60` },
          { text: '🚫 Бан', callback_data: `ban_${violation_id}` }
        ],
        [
          { text: '👤 В белый список', callback_data: `whitelist_${violation_id}` }
        ]
      ]
    };

    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: adminChatId,
        text: notificationText,
        parse_mode: 'Markdown',
        reply_markup: keyboard,
        disable_web_page_preview: true
      })
    });

    const result = await response.json();
    
    if (result.ok) {
      console.log(`✅ Уведомление администратору отправлено для нарушения ${violation_id}`);
      return true;
    } else {
      console.error('Ошибка отправки уведомления:', result.description);
      return false;
    }
  } catch (error) {
    console.error('Ошибка отправки уведомления администратору:', error);
    return false;
  }
}

/**
 * Функция для автоматического сохранения информации о канале
 */
async function saveChannelInfo(chatInfo, client) {
  try {
    if (!chatInfo || !chatInfo.id) return;

    const { id, title, username, type, description } = chatInfo;

    // Проверяем, существует ли канал
    const existingChannel = await client.query(
      'SELECT id FROM telegram_channels WHERE telegram_id = $1',
      [id]
    );

    if (existingChannel.rows.length > 0) {
      // Обновляем существующий канал
      await client.query(`
        UPDATE telegram_channels
        SET title = $2, username = $3, type = $4, description = $5,
            last_activity = CURRENT_TIMESTAMP, is_active = true
        WHERE telegram_id = $1
      `, [id, title, username, type, description]);
    } else {
      // Добавляем новый канал
      await client.query(`
        INSERT INTO telegram_channels
        (telegram_id, title, username, type, description, is_active, added_at, last_activity)
        VALUES ($1, $2, $3, $4, $5, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `, [id, title, username, type, description]);
    }

    console.log(`📝 Информация о канале ${title} (${id}) сохранена`);
  } catch (error) {
    console.error('Ошибка сохранения информации о канале:', error);
  }
}

/**
 * Функция для записи нарушения в базу данных и добавления в очередь модерации
 */
async function recordViolation(telegramId, username, violationType, messageText, detectedPatterns, severity, client) {
  try {
    // Создаем уникальный ID для нарушения
    const violationId = `${Date.now()}_${telegramId}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Записываем в историю нарушений
    await client.query(`
      INSERT INTO moderation_violations
      (telegram_id, username, violation_type, message_text, detected_patterns, severity, admin_notified, auto_action, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, true, false, CURRENT_TIMESTAMP)
    `, [telegramId, username, violationType, messageText, JSON.stringify(detectedPatterns), severity]);

    // Добавляем в очередь модерации для рассмотрения администратором
    await client.query(`
      INSERT INTO moderation_queue
      (violation_id, user_id, message_text, violation_type, severity, status, priority, created_at)
      VALUES ($1, $2, $3, $4, $5, 'pending', $6, CURRENT_TIMESTAMP)
    `, [violationId, telegramId, messageText, violationType, severity, severity >= 3 ? 3 : severity]);

    console.log(`📋 Нарушение записано: ${violationType} от пользователя ${telegramId}, добавлено в очередь модерации`);
    return violationId;
  } catch (error) {
    console.error('Ошибка записи нарушения:', error);
    return null;
  }
}

/**
 * Функция для создания или получения пользователя в основной таблице users
 */
async function getOrCreateUser(telegramUser, client) {
  // Проверяем, существует ли пользователь
  let userResult = await client.query(
    'SELECT id, is_blocked FROM users WHERE telegram_id = $1',
    [telegramUser.id]
  );
  
  if (userResult.rows.length > 0) {
    // Обновляем информацию о пользователе
    await client.query(
      `UPDATE users
       SET username = $2, first_name = $3, last_name = $4, last_activity = CURRENT_TIMESTAMP
       WHERE telegram_id = $1`,
      [
        telegramUser.id,
        telegramUser.username || null,
        telegramUser.first_name || null,
        telegramUser.last_name || null
      ]
    );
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
  
  return insertResult.rows[0];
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
    // Ищем активный челлендж с данным хештегом
    const challengeResult = await client.query(
      'SELECT id, points FROM challenges WHERE hashtag = $1 AND is_active = true',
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

/**
 * POST /api/telegram/webhook - Webhook для получения сообщений от Telegram
 * Этот endpoint должен быть публичным (без аутентификации)
 */
router.post('/webhook', async (req, res) => {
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
    
    // Обрабатываем только сообщения
    if (!update.message) {
      return res.status(200).json({ status: 'ok', message: 'No message to process' });
    }
    
    const message = update.message;
    
    // Проверяем, что сообщение отправлено пользователем (не ботом)
    if (!message.from || message.from.is_bot) {
      return res.status(200).json({ status: 'ok', message: 'Message from bot ignored' });
    }
    
    console.log(`📨 Processing message from user ${message.from.id} (${message.from.first_name})`);
    
    const result = await transaction(async (client) => {
      // Автоматически сохраняем информацию о канале
      if (message.chat) {
        await saveChannelInfo(message.chat, client);
      }
      
      // Получаем настройку чувствительности спам-детекции
      const sensitivityResult = await client.query(
        'SELECT setting_value FROM moderation_settings WHERE setting_key = $1',
        ['spam_detection_sensitivity']
      );
      const spamSensitivity = sensitivityResult.rows[0]?.setting_value ?
        parseInt(sensitivityResult.rows[0].setting_value) : 2; // fallback к 2 если настройка не найдена
      
      // Проверяем сообщение на спам и нарушения
      let moderationResult = null;
      let isViolation = false;
      
      if (message.text) {
        moderationResult = await spamDetector.checkMessage(message.text, message.from.id);
        
        // Определяем, является ли это нарушением, используя настройку из БД
        isViolation = moderationResult.is_spam ||
                     moderationResult.is_advertisement ||
                     moderationResult.contains_banned_words ||
                     moderationResult.severity_score >= spamSensitivity;
        
        if (isViolation) {
          console.log(`🚨 Violation detected from user ${message.from.id}: score ${moderationResult.severity_score}`);
          
          // Записываем нарушение
          const violationType = moderationResult.is_spam ? 'spam' :
                               moderationResult.is_advertisement ? 'advertisement' :
                               moderationResult.contains_banned_words ? 'banned_word' : 'suspicious';
          
          const violationId = await recordViolation(
            message.from.id,
            message.from.username,
            violationType,
            message.text,
            moderationResult.detected_patterns,
            moderationResult.severity_score,
            client
          );
          
          // Отправляем уведомление администратору, используя настройку из БД
          if (moderationResult.severity_score >= spamSensitivity && violationId) {
            const messageData = {
              telegram_id: message.from.id,
              username: message.from.username,
              first_name: message.from.first_name,
              message_text: message.text,
              violation_id: violationId,
              violation_type: violationType,
              detected_issues: moderationResult.detected_patterns,
              severity: moderationResult.severity_score,
              recommended_action: moderationResult.recommended_action,
              message_id: message.message_id
            };
            
            // Асинхронно отправляем уведомление (не блокируем ответ)
            setImmediate(() => {
              sendAdminNotification(messageData, moderationResult).catch(error => {
                console.error('Failed to send admin notification:', error);
              });
            });
          }
        }
      }
      
      // Извлекаем хештеги из сообщения
      const hashtags = message.text ? extractHashtags(message.text) : [];
      
      // Если есть нарушение, игнорируем хештеги (любой уровень нарушения)
      if (isViolation) {
        console.log(`🚫 Violation detected (score: ${moderationResult.severity_score}), ignoring hashtags from user ${message.from.id}`);
        return {
          status: 'violation_detected',
          user_id: message.from.id,
          moderation: moderationResult,
          hashtags_ignored: hashtags.length,
          violation_type: moderationResult.is_spam ? 'spam' :
                         moderationResult.is_advertisement ? 'advertisement' :
                         moderationResult.contains_banned_words ? 'banned_word' : 'suspicious'
        };
      }
      
      // Обрабатываем хештеги только если они есть
      if (hashtags.length === 0) {
        console.log('📨 No hashtags found');
        return {
          status: isViolation ? 'violation_detected' : 'no_hashtags',
          user_id: message.from.id,
          moderation: moderationResult
        };
      }
      
      console.log(`📨 Found hashtags: ${hashtags.join(', ')}`);
      
      // Создаем пользователя только при участии в конкурсе
      const user = await getOrCreateUser(message.from, client);
      
      if (user.is_blocked) {
        console.log(`User ${user.id} is blocked, ignoring message`);
        return {
          status: 'blocked',
          user_id: user.id,
          moderation: moderationResult
        };
      }
      
      // Обрабатываем хештеги и начисляем баллы
      const submissions = await processHashtags(user, hashtags, message.text, client);
      const totalPointsAwarded = submissions.reduce((sum, sub) => sum + sub.points_awarded, 0);
      
      return {
        status: 'processed',
        user_id: user.id,
        user_created_or_updated: true,
        hashtags_found: hashtags.length,
        hashtags_processed: hashtags.length,
        submissions_created: submissions.length,
        total_points_awarded: totalPointsAwarded,
        submissions: submissions,
        moderation: moderationResult,
        violation_detected: isViolation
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
 * POST /api/telegram/set-webhook - Установить webhook URL
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.post('/set-webhook', async (req, res) => {
  try {
    const { webhook_url, secret_token } = req.body;
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!botToken) {
      return res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN не настроен' });
    }
    
    if (!webhook_url) {
      return res.status(400).json({ error: 'webhook_url обязателен' });
    }
    
    // Устанавливаем webhook
    const response = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: webhook_url,
        secret_token: secret_token || undefined,
        allowed_updates: ['message']
      })
    });
    
    const data = await response.json();
    
    if (!data.ok) {
      return res.status(400).json({
        error: 'Failed to set webhook',
        details: data.description
      });
    }
    
    res.json({
      success: true,
      message: 'Webhook установлен успешно',
      webhook_url: webhook_url
    });
    
  } catch (error) {
    console.error('Error setting webhook:', error);
    res.status(500).json({ error: 'Ошибка установки webhook' });
  }
});

/**
 * GET /api/telegram/webhook-info - Получить информацию о webhook
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.get('/webhook-info', async (req, res) => {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!botToken) {
      return res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN не настроен' });
    }
    
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
    const data = await response.json();
    
    if (!data.ok) {
      return res.status(400).json({
        error: 'Failed to get webhook info',
        details: data.description
      });
    }
    
    res.json(data.result);
    
  } catch (error) {
    console.error('Error getting webhook info:', error);
    res.status(500).json({ error: 'Ошибка получения информации о webhook' });
  }
});

/**
 * POST /api/telegram/set-admin-chat - Установить chat_id администратора
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.post('/set-admin-chat', async (req, res) => {
  try {
    const { channel_username } = req.body;
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!botToken) {
      return res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN не настроен' });
    }
    
    if (!channel_username) {
      return res.status(400).json({ error: 'channel_username обязателен' });
    }
    
    // Убираем @ если есть
    const cleanUsername = channel_username.startsWith('@') ? channel_username.slice(1) : channel_username;
    
    // Получаем информацию о канале
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=@${cleanUsername}`);
    const data = await response.json();
    
    if (!data.ok) {
      return res.status(400).json({
        error: 'Канал не найден или бот не имеет доступа',
        details: data.description
      });
    }
    
    const chat = data.result;
    
    // Сохраняем chat_id в настройках
    await query(
      'UPDATE moderation_settings SET setting_value = $1, updated_at = CURRENT_TIMESTAMP WHERE setting_key = $2',
      [chat.id.toString(), 'admin_telegram_id']
    );
    
    res.json({
      success: true,
      message: 'Chat ID администратора установлен',
      chat_info: {
        id: chat.id,
        title: chat.title,
        username: chat.username,
        type: chat.type
      }
    });
    
  } catch (error) {
    console.error('Error setting admin chat:', error);
    res.status(500).json({ error: 'Ошибка установки chat ID администратора' });
  }
});

/**
 * GET /api/telegram/admin-chat - Получить текущий chat_id администратора
 * Примечание: authMiddleware и roleMiddleware применяются на уровне роутера в index.js
 */
router.get('/admin-chat', async (req, res) => {
  try {
    const result = await query(
      'SELECT setting_value FROM moderation_settings WHERE setting_key = $1',
      ['admin_telegram_id']
    );
    
    const chatId = result.rows[0]?.setting_value;
    
    if (!chatId) {
      return res.json({
        configured: false,
        message: 'Chat ID администратора не настроен'
      });
    }
    
    // Пробуем получить информацию о канале
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (botToken) {
      try {
        const response = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=${chatId}`);
        const data = await response.json();
        
        if (data.ok) {
          return res.json({
            configured: true,
            chat_id: chatId,
            chat_info: {
              id: data.result.id,
              title: data.result.title,
              username: data.result.username,
              type: data.result.type
            }
          });
        }
      } catch (error) {
        console.warn('Failed to get chat info:', error);
      }
    }
    
    res.json({
      configured: true,
      chat_id: chatId,
      message: 'Chat ID настроен, но информация о канале недоступна'
    });
    
  } catch (error) {
    console.error('Error getting admin chat:', error);
    res.status(500).json({ error: 'Ошибка получения chat ID администратора' });
  }
});

module.exports = router;

// Экспортируем функции для тестирования и использования
module.exports.extractHashtags = extractHashtags;
module.exports.processHashtags = processHashtags;
module.exports.getOrCreateUser = getOrCreateUser;