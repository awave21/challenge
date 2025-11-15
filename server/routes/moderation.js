const express = require('express');
const router = express.Router();
const { query, transaction } = require('../config/database');
const ImprovedHybridSpamDetector = require('../utils/improvedHybridDetector');
const telegramNotifications = require('../utils/telegramNotifications');
const crypto = require('crypto');

/**
 * Класс для детекции спама и рекламы
 */
class SpamDetector {
  constructor() {
    this.patterns = new Map();
    this.settings = new Map();
    this.loadPatterns();
    this.loadSettings();
  }

  async loadPatterns() {
    try {
      const result = await query(
        'SELECT * FROM spam_patterns WHERE is_active = true ORDER BY severity DESC'
      );
      
      this.patterns.clear();
      for (const pattern of result.rows) {
        if (!this.patterns.has(pattern.pattern_type)) {
          this.patterns.set(pattern.pattern_type, []);
        }
        this.patterns.get(pattern.pattern_type).push({
          id: pattern.id,
          value: pattern.pattern_value,
          severity: pattern.severity,
          description: pattern.description
        });
      }
    } catch (error) {
      console.error('Failed to load spam patterns:', error);
    }
  }

  async loadSettings() {
    try {
      const result = await query('SELECT setting_key, setting_value, setting_type FROM moderation_settings');
      
      this.settings.clear();
      for (const setting of result.rows) {
        let value = setting.setting_value;
        if (setting.setting_type === 'boolean') {
          value = value === 'true';
        } else if (setting.setting_type === 'number') {
          value = parseInt(value, 10);
        } else if (setting.setting_type === 'json') {
          try {
            value = JSON.parse(value);
          } catch (e) {
            console.warn(`Invalid JSON in setting ${setting.setting_key}:`, value);
          }
        }
        this.settings.set(setting.setting_key, value);
      }
    } catch (error) {
      console.error('Failed to load moderation settings:', error);
    }
  }

  async checkMessage(messageText, telegramId) {
    if (!messageText || typeof messageText !== 'string') {
      return {
        is_spam: false,
        is_advertisement: false,
        contains_banned_words: false,
        detected_patterns: [],
        severity_score: 0,
        recommended_action: 'none',
        bypass_whitelist: false
      };
    }

    // Проверяем белый список
    const whitelistResult = await query(
      'SELECT id FROM moderation_whitelist WHERE telegram_id = $1 AND is_active = true',
      [telegramId]
    );

    const isWhitelisted = whitelistResult.rows.length > 0;
    const bypassAll = this.settings.get('whitelist_bypass_enabled') && isWhitelisted;

    if (bypassAll) {
      return {
        is_spam: false,
        is_advertisement: false,
        contains_banned_words: false,
        detected_patterns: [],
        severity_score: 0,
        recommended_action: 'none',
        bypass_whitelist: true
      };
    }

    const detectedPatterns = [];
    let severityScore = 0;
    let isSpam = false;
    let isAdvertisement = false;
    let containsBannedWords = false;

    // Проверяем URL паттерны
    const urlPatterns = this.patterns.get('url') || [];
    for (const pattern of urlPatterns) {
      try {
        const regex = new RegExp(pattern.value, 'gi');
        if (regex.test(messageText)) {
          detectedPatterns.push(`URL: ${pattern.description || pattern.value}`);
          severityScore += pattern.severity;
          isAdvertisement = true;
        }
      } catch (error) {
        console.warn(`Invalid regex pattern: ${pattern.value}`, error);
      }
    }

    // Проверяем ключевые слова
    const keywordPatterns = this.patterns.get('keyword') || [];
    for (const pattern of keywordPatterns) {
      try {
        const regex = new RegExp(pattern.value, 'gi');
        if (regex.test(messageText)) {
          detectedPatterns.push(`Keyword: ${pattern.description || pattern.value}`);
          severityScore += pattern.severity;
          if (pattern.severity >= 2) {
            isAdvertisement = true;
          }
          if (pattern.severity >= 3) {
            containsBannedWords = true;
          }
        }
      } catch (error) {
        console.warn(`Invalid regex pattern: ${pattern.value}`, error);
      }
    }

    // Проверяем телефоны
    const phonePatterns = this.patterns.get('phone') || [];
    for (const pattern of phonePatterns) {
      try {
        const regex = new RegExp(pattern.value, 'gi');
        if (regex.test(messageText)) {
          detectedPatterns.push(`Phone: ${pattern.description || 'Phone number detected'}`);
          severityScore += pattern.severity;
          isAdvertisement = true;
        }
      } catch (error) {
        console.warn(`Invalid regex pattern: ${pattern.value}`, error);
      }
    }

    // Проверяем email
    const emailPatterns = this.patterns.get('email') || [];
    for (const pattern of emailPatterns) {
      try {
        const regex = new RegExp(pattern.value, 'gi');
        if (regex.test(messageText)) {
          detectedPatterns.push(`Email: ${pattern.description || 'Email detected'}`);
          severityScore += pattern.severity;
          isAdvertisement = true;
        }
      } catch (error) {
        console.warn(`Invalid regex pattern: ${pattern.value}`, error);
      }
    }

    // Проверяем regex паттерны
    const regexPatterns = this.patterns.get('regex') || [];
    for (const pattern of regexPatterns) {
      try {
        const regex = new RegExp(pattern.value, 'gi');
        if (regex.test(messageText)) {
          detectedPatterns.push(`Pattern: ${pattern.description || pattern.value}`);
          severityScore += pattern.severity;
          isSpam = true;
        }
      } catch (error) {
        console.warn(`Invalid regex pattern: ${pattern.value}`, error);
      }
    }

    // Определяем рекомендуемое действие
    let recommendedAction = 'none';
    if (severityScore >= 6) {
      recommendedAction = 'ban';
    } else if (severityScore >= 4) {
      recommendedAction = 'review';
    } else if (severityScore >= 2) {
      recommendedAction = 'mute';
    } else if (severityScore >= 1) {
      recommendedAction = 'warning';
    }

    return {
      is_spam: isSpam || severityScore >= 3,
      is_advertisement: isAdvertisement,
      contains_banned_words: containsBannedWords,
      detected_patterns: detectedPatterns,
      severity_score: severityScore,
      recommended_action: recommendedAction,
      bypass_whitelist: isWhitelisted
    };
  }
}

// Создаем глобальный экземпляр детектора
const spamDetector = new SpamDetector();

// Создаем экземпляр улучшенного детектора для тестирования
const hybridDetector = new ImprovedHybridSpamDetector({
  huggingface_key: process.env.HUGGINGFACE_API_KEY,
  openai_key: process.env.OPENAI_API_KEY,
  yandex_key: process.env.YANDEX_API_KEY,
  yandex_folder: process.env.YANDEX_FOLDER_ID,
  enabled_detectors: (process.env.ENABLED_DETECTORS || 'rule_based').split(',')
});

// Используем готовый экземпляр Telegram уведомлений
// const telegramNotifications уже импортирован выше

/**
 * GET /api/moderation/stats - Получить статистику модерации
 */
router.get('/stats', async (req, res) => {
  try {
    // Динамически вычисляем статистику из актуальных данных
    const [
      whitelistResult,
      violationsTodayResult,
      violationsWeekResult,
      activePatternsResult,
      pendingReviewsResult,
      uniqueViolatorsResult
    ] = await Promise.all([
      query('SELECT COUNT(*) as count FROM moderation_whitelist WHERE is_active = true'),
      query('SELECT COUNT(*) as count FROM moderation_violations WHERE DATE(created_at) = CURRENT_DATE'),
      query('SELECT COUNT(*) as count FROM moderation_violations WHERE created_at >= CURRENT_DATE - INTERVAL \'7 days\''),
      query('SELECT COUNT(*) as count FROM spam_patterns WHERE is_active = true'),
      query('SELECT COUNT(*) as count FROM moderation_queue WHERE status = \'pending\''),
      query('SELECT COUNT(DISTINCT telegram_id) as count FROM moderation_violations WHERE DATE(created_at) = CURRENT_DATE')
    ]);

    const stats = {
      whitelist_count: parseInt(whitelistResult.rows[0].count),
      violations_today: parseInt(violationsTodayResult.rows[0].count),
      violations_week: parseInt(violationsWeekResult.rows[0].count),
      active_patterns: parseInt(activePatternsResult.rows[0].count),
      pending_reviews: parseInt(pendingReviewsResult.rows[0].count),
      unique_violators_today: parseInt(uniqueViolatorsResult.rows[0].count)
    };

    res.json(stats);
  } catch (error) {
    console.error('Error fetching moderation stats:', error);
    res.status(500).json({ error: 'Ошибка получения статистики модерации' });
  }
});

/**
 * POST /api/moderation/check-message - Проверить сообщение на спам
 */
router.post('/check-message', async (req, res) => {
  try {
    const { message_text, telegram_id } = req.body;

    if (!message_text) {
      return res.status(400).json({ error: 'message_text обязателен' });
    }

    const result = await spamDetector.checkMessage(message_text, telegram_id || 0);
    res.json(result);
  } catch (error) {
    console.error('Error checking message:', error);
    res.status(500).json({ error: 'Ошибка проверки сообщения' });
  }
});

/**
 * POST /api/moderation/check-message-hybrid - Проверить сообщение гибридным детектором
 */
router.post('/check-message-hybrid', async (req, res) => {
  try {
    const { message_text, use_external_apis = false } = req.body;

    if (!message_text) {
      return res.status(400).json({ error: 'message_text обязателен' });
    }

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

/**
 * GET /api/moderation/detector-stats - Получить статистику детекторов
 */
router.get('/detector-stats', async (req, res) => {
  try {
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

/**
 * GET /api/moderation/whitelist - Получить белый список
 */
router.get('/whitelist', async (req, res) => {
  try {
    const { page = 1, limit = 50, active_only = 'true' } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '';
    const params = [limit, offset];

    if (active_only === 'true') {
      whereClause = 'WHERE is_active = true';
    }

    const result = await query(`
      SELECT w.*, u.first_name as admin_first_name, u.username as admin_username
      FROM moderation_whitelist w
      LEFT JOIN users u ON w.added_by_admin_id = u.id
      ${whereClause}
      ORDER BY w.created_at DESC
      LIMIT $1 OFFSET $2
    `, params);

    const countResult = await query(`
      SELECT COUNT(*) as total FROM moderation_whitelist ${whereClause}
    `);

    res.json({
      data: result.rows,
      total: parseInt(countResult.rows[0].total),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Error fetching whitelist:', error);
    res.status(500).json({ error: 'Ошибка получения белого списка' });
  }
});

/**
 * POST /api/moderation/whitelist - Добавить пользователя в белый список
 */
router.post('/whitelist', async (req, res) => {
  try {
    const { telegram_id, username, first_name, last_name, reason } = req.body;
    const adminId = req.user?.id;

    if (!telegram_id) {
      return res.status(400).json({ error: 'telegram_id обязателен' });
    }

    // Проверяем, не существует ли уже запись
    const existing = await query(
      'SELECT id FROM moderation_whitelist WHERE telegram_id = $1',
      [telegram_id]
    );

    if (existing.rows.length > 0) {
      // Обновляем существующую запись
      await query(`
        UPDATE moderation_whitelist
        SET username = $2, first_name = $3, last_name = $4, reason = $5,
            is_active = true, updated_at = CURRENT_TIMESTAMP
        WHERE telegram_id = $1
      `, [telegram_id, username, first_name, last_name, reason]);
    } else {
      // Создаем новую запись
      await query(`
        INSERT INTO moderation_whitelist
        (telegram_id, username, first_name, last_name, reason, added_by_admin_id, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, true)
      `, [telegram_id, username, first_name, last_name, reason, adminId]);
    }

    res.json({ success: true, message: 'Пользователь добавлен в белый список' });
  } catch (error) {
    console.error('Error adding to whitelist:', error);
    res.status(500).json({ error: 'Ошибка добавления в белый список' });
  }
});

/**
 * DELETE /api/moderation/whitelist/:id - Удалить из белого списка
 */
router.delete('/whitelist/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await query(
      'UPDATE moderation_whitelist SET is_active = false WHERE id = $1',
      [id]
    );

    res.json({ success: true, message: 'Пользователь удален из белого списка' });
  } catch (error) {
    console.error('Error removing from whitelist:', error);
    res.status(500).json({ error: 'Ошибка удаления из белого списка' });
  }
});

/**
 * GET /api/moderation/violations - Получить историю нарушений
 */
router.get('/violations', async (req, res) => {
  try {
    const { page = 1, limit = 50, telegram_id, violation_type, action_taken, days = 30 } = req.query;
    const offset = (page - 1) * limit;

    // Валидация параметра days для предотвращения SQL-инъекций
    const validDays = parseInt(days, 10);
    if (isNaN(validDays) || validDays < 1 || validDays > 365) {
      return res.status(400).json({ error: 'Параметр days должен быть числом от 1 до 365' });
    }

    let whereClause = `WHERE created_at >= CURRENT_DATE - INTERVAL '${validDays} days'`;
    const params = [limit, offset];

    if (telegram_id) {
      whereClause += ` AND telegram_id = $${params.length + 1}`;
      params.push(telegram_id);
    }

    if (violation_type) {
      whereClause += ` AND violation_type = $${params.length + 1}`;
      params.push(violation_type);
    }

    if (action_taken) {
      whereClause += ` AND action_taken = $${params.length + 1}`;
      params.push(action_taken);
    }

    const result = await query(`
      SELECT * FROM moderation_violations
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2
    `, params);

    const countParams = params.slice(2); // Убираем limit и offset
    const countResult = await query(`
      SELECT COUNT(*) as total FROM moderation_violations ${whereClause}
    `, countParams);

    res.json({
      data: result.rows,
      total: parseInt(countResult.rows[0].total),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Error fetching violations:', error);
    res.status(500).json({ error: 'Ошибка получения истории нарушений' });
  }
});

/**
 * GET /api/moderation/patterns - Получить паттерны спама
 */
router.get('/patterns', async (req, res) => {
  try {
    const { active_only = 'true', pattern_type } = req.query;

    let whereClause = '';
    const params = [];

    if (active_only === 'true') {
      whereClause = 'WHERE is_active = true';
    }

    if (pattern_type) {
      whereClause += whereClause ? ' AND' : 'WHERE';
      whereClause += ` pattern_type = $${params.length + 1}`;
      params.push(pattern_type);
    }

    const result = await query(`
      SELECT p.*, u.first_name as admin_first_name, u.username as admin_username
      FROM spam_patterns p
      LEFT JOIN users u ON p.created_by_admin_id = u.id
      ${whereClause}
      ORDER BY p.severity DESC, p.created_at DESC
    `, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching patterns:', error);
    res.status(500).json({ error: 'Ошибка получения паттернов' });
  }
});

/**
 * POST /api/moderation/patterns - Добавить новый паттерн
 */
router.post('/patterns', async (req, res) => {
  try {
    const { pattern_type, pattern_value, description, severity = 1 } = req.body;
    const adminId = req.user?.id;

    if (!pattern_type || !pattern_value) {
      return res.status(400).json({ error: 'pattern_type и pattern_value обязательны' });
    }

    if (!['url', 'keyword', 'regex', 'phone', 'email'].includes(pattern_type)) {
      return res.status(400).json({ error: 'Недопустимый тип паттерна' });
    }

    if (severity < 1 || severity > 3) {
      return res.status(400).json({ error: 'Серьезность должна быть от 1 до 3' });
    }

    // Проверяем валидность regex паттерна
    if (pattern_type === 'regex') {
      try {
        new RegExp(pattern_value);
      } catch (error) {
        return res.status(400).json({ error: 'Недопустимое регулярное выражение' });
      }
    }

    await query(`
      INSERT INTO spam_patterns (pattern_type, pattern_value, description, severity, created_by_admin_id, is_active)
      VALUES ($1, $2, $3, $4, $5, true)
    `, [pattern_type, pattern_value, description, severity, adminId]);

    // Перезагружаем паттерны в детекторе
    await spamDetector.loadPatterns();

    res.json({ success: true, message: 'Паттерн добавлен' });
  } catch (error) {
    console.error('Error adding pattern:', error);
    res.status(500).json({ error: 'Ошибка добавления паттерна' });
  }
});

/**
 * PUT /api/moderation/patterns/:id - Обновить паттерн
 */
router.put('/patterns/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { pattern_value, description, severity, is_active } = req.body;

    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (pattern_value !== undefined) {
      updates.push(`pattern_value = $${paramIndex++}`);
      params.push(pattern_value);
    }

    if (description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      params.push(description);
    }

    if (severity !== undefined) {
      if (severity < 1 || severity > 3) {
        return res.status(400).json({ error: 'Серьезность должна быть от 1 до 3' });
      }
      updates.push(`severity = $${paramIndex++}`);
      params.push(severity);
    }

    if (is_active !== undefined) {
      updates.push(`is_active = $${paramIndex++}`);
      params.push(is_active);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'Нет данных для обновления' });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    params.push(id);

    await query(`
      UPDATE spam_patterns
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
    `, params);

    // Перезагружаем паттерны в детекторе
    await spamDetector.loadPatterns();

    res.json({ success: true, message: 'Паттерн обновлен' });
  } catch (error) {
    console.error('Error updating pattern:', error);
    res.status(500).json({ error: 'Ошибка обновления паттерна' });
  }
});

/**
 * DELETE /api/moderation/patterns/:id - Удалить паттерн
 */
router.delete('/patterns/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await query('DELETE FROM spam_patterns WHERE id = $1', [id]);

    // Перезагружаем паттерны в детекторе
    await spamDetector.loadPatterns();

    res.json({ success: true, message: 'Паттерн удален' });
  } catch (error) {
    console.error('Error deleting pattern:', error);
    res.status(500).json({ error: 'Ошибка удаления паттерна' });
  }
});

/**
 * GET /api/moderation/settings - Получить настройки модерации
 */
router.get('/settings', async (req, res) => {
  try {
    const result = await query('SELECT * FROM moderation_settings ORDER BY setting_key');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Ошибка получения настроек' });
  }
});

/**
 * PUT /api/moderation/settings/:key - Обновить настройку
 */
router.put('/settings/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;
    const adminId = req.user?.id;

    console.log(`🔧 MODERATION: Updating setting ${key} = ${value} by user ${adminId}`);

    if (value === undefined) {
      console.warn(`⚠️ MODERATION: Missing value for setting ${key}`);
      return res.status(400).json({ error: 'value обязателен' });
    }

    // Получаем тип настройки для валидации
    const settingResult = await query(
      'SELECT setting_type FROM moderation_settings WHERE setting_key = $1',
      [key]
    );

    if (settingResult.rows.length === 0) {
      console.warn(`⚠️ MODERATION: Setting ${key} not found`);
      return res.status(404).json({ error: 'Настройка не найдена' });
    }

    const settingType = settingResult.rows[0].setting_type;
    let validatedValue = String(value);

    // Валидация по типу
    if (settingType === 'boolean') {
      if (typeof value !== 'boolean' && value !== 'true' && value !== 'false') {
        console.warn(`⚠️ MODERATION: Invalid boolean value for ${key}: ${value}`);
        return res.status(400).json({ error: 'Значение должно быть boolean' });
      }
      validatedValue = String(value);
    } else if (settingType === 'number') {
      const numValue = Number(value);
      if (isNaN(numValue)) {
        console.warn(`⚠️ MODERATION: Invalid number value for ${key}: ${value}`);
        return res.status(400).json({ error: 'Значение должно быть числом' });
      }
      validatedValue = String(numValue);
    } else if (settingType === 'json') {
      try {
        JSON.parse(String(value));
        validatedValue = String(value);
      } catch (error) {
        console.warn(`⚠️ MODERATION: Invalid JSON value for ${key}: ${value}`);
        return res.status(400).json({ error: 'Значение должно быть валидным JSON' });
      }
    }

    await query(`
      UPDATE moderation_settings
      SET setting_value = $1, updated_by_admin_id = $2, updated_at = CURRENT_TIMESTAMP
      WHERE setting_key = $3
    `, [validatedValue, adminId, key]);

    // Перезагружаем настройки в детекторе
    await spamDetector.loadSettings();

    console.log(`✅ MODERATION: Setting ${key} updated successfully to ${validatedValue}`);
    res.json({ success: true, message: 'Настройка обновлена' });
  } catch (error) {
    console.error('❌ MODERATION: Error updating setting:', error);
    res.status(500).json({ error: 'Ошибка обновления настройки' });
  }
});

/**
 * GET /api/moderation/queue - Получить очередь на модерацию
 */
router.get('/queue', async (req, res) => {
  try {
    const { page = 1, limit = 50, status = 'pending' } = req.query;
    const offset = (page - 1) * limit;

    const result = await query(`
      SELECT q.*, u.first_name as admin_first_name, u.username as admin_username
      FROM moderation_queue q
      LEFT JOIN users u ON q.reviewed_by_admin_id = u.id
      WHERE q.status = $1
      ORDER BY q.priority DESC, q.created_at ASC
      LIMIT $2 OFFSET $3
    `, [status, limit, offset]);

    const countResult = await query(
      'SELECT COUNT(*) as total FROM moderation_queue WHERE status = $1',
      [status]
    );

    res.json({
      data: result.rows,
      total: parseInt(countResult.rows[0].total),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Error fetching moderation queue:', error);
    res.status(500).json({ error: 'Ошибка получения очереди модерации' });
  }
});

/**
 * POST /api/moderation/queue/:id/review - Рассмотреть сообщение из очереди
 */
router.post('/queue/:id/review', async (req, res) => {
  try {
    const { id } = req.params;
    const { action, comment, duration } = req.body; // action: 'approved', 'rejected', 'banned', 'muted', 'whitelisted'
    const adminId = req.user?.id;

    if (!['approved', 'rejected', 'banned', 'muted', 'whitelisted'].includes(action)) {
      return res.status(400).json({ error: 'Недопустимое действие' });
    }

    // Получаем данные из очереди и связанного нарушения
    const queueResult = await query(`
      SELECT q.*, v.telegram_id, v.chat_id, v.message_id, v.id as violation_id
      FROM moderation_queue q
      LEFT JOIN moderation_violations v ON q.violation_id = v.id
      WHERE q.id = $1
    `, [id]);

    if (queueResult.rows.length === 0) {
      return res.status(404).json({ error: 'Запись в очереди не найдена' });
    }

    const queueItem = queueResult.rows[0];
    const { telegram_id: telegramId, chat_id: chatId, message_id: messageId, violation_id: violationId } = queueItem;

    let telegramResults = [];
    let success = true;

    // Выполняем реальные действия в Telegram в зависимости от типа действия
    switch (action) {
      case 'approved':
        // Для одобрения никаких действий в Telegram не требуется
        console.log(`✅ Web approve violation ${violationId} for user ${telegramId}`);
        break;

      case 'rejected':
        // Удаляем сообщение из канала
        if (chatId && messageId) {
          try {
            const deleteResult = await telegramNotifications.deleteMessage(chatId, messageId);
            telegramResults.push({
              action: 'delete_message',
              success: deleteResult,
              chat_id: chatId,
              message_id: messageId
            });
            console.log(`🗑️ Web delete message ${messageId} in chat ${chatId}: ${deleteResult ? '✅' : '❌'}`);
          } catch (error) {
            console.error(`❌ Failed to delete message ${messageId}:`, error.message);
            telegramResults.push({
              action: 'delete_message',
              success: false,
              error: error.message
            });
          }
        }
        break;

      case 'banned':
        // Блокируем пользователя в канале
        if (chatId && telegramId) {
          try {
            const banResult = await telegramNotifications.banChatMember(chatId, telegramId);
            telegramResults.push({
              action: 'ban_user',
              success: banResult,
              chat_id: chatId,
              user_id: telegramId
            });
            console.log(`🚫 Web ban user ${telegramId} in chat ${chatId}: ${banResult ? '✅' : '❌'}`);
          } catch (error) {
            console.error(`❌ Failed to ban user ${telegramId}:`, error.message);
            telegramResults.push({
              action: 'ban_user',
              success: false,
              error: error.message
            });
          }
        }

        // Блокируем пользователя в БД
        await query('UPDATE users SET is_blocked = true WHERE telegram_id = $1', [telegramId]);
        break;

      case 'muted':
        // Мутим пользователя в канале
        if (chatId && telegramId) {
          const muteDuration = parseInt(duration) || 60;
          try {
            const untilDate = Math.floor(Date.now() / 1000) + (muteDuration * 60);
            const muteResult = await telegramNotifications.restrictChatMember(chatId, telegramId, untilDate);
            telegramResults.push({
              action: 'mute_user',
              success: muteResult,
              chat_id: chatId,
              user_id: telegramId,
              duration_minutes: muteDuration
            });
            console.log(`🔇 Web mute user ${telegramId} for ${muteDuration} min in chat ${chatId}: ${muteResult ? '✅' : '❌'}`);
          } catch (error) {
            console.error(`❌ Failed to mute user ${telegramId}:`, error.message);
            telegramResults.push({
              action: 'mute_user',
              success: false,
              error: error.message
            });
          }
        }
        break;

      case 'whitelisted':
        // Добавляем в белый список
        try {
          await query(`
            INSERT INTO moderation_whitelist (telegram_id, added_by_admin_id, is_active)
            VALUES ($1, $2, true)
            ON CONFLICT (telegram_id) DO UPDATE SET is_active = true, added_at = CURRENT_TIMESTAMP
          `, [telegramId, adminId]);
          console.log(`👤 Web whitelist user ${telegramId}: ✅`);
        } catch (error) {
          console.error(`❌ Failed to whitelist user ${telegramId}:`, error.message);
          success = false;
        }
        break;
    }

    // Обновляем статус в очереди
    await query(`
      UPDATE moderation_queue
      SET status = $1, reviewed_by_admin_id = $2, admin_comment = $3, reviewed_at = CURRENT_TIMESTAMP
      WHERE id = $4
    `, [action, adminId, comment, id]);

    // Обновляем статус нарушения если есть violation_id
    if (violationId) {
      const actionMapping = {
        'approved': 'approved',
        'rejected': 'rejected',
        'banned': 'banned',
        'muted': 'muted',
        'whitelisted': 'whitelisted'
      };
      
      await query(
        'UPDATE moderation_violations SET admin_action = $1, admin_action_at = CURRENT_TIMESTAMP WHERE id = $2',
        [actionMapping[action], violationId]
      );
    }

    res.json({
      success: true,
      message: 'Сообщение рассмотрено',
      telegram_actions: telegramResults
    });
  } catch (error) {
    console.error('Error reviewing message:', error);
    res.status(500).json({ error: 'Ошибка рассмотрения сообщения' });
  }
});

/**
 * GET /api/moderation/api-usage - Получить статистику использования API
 */
router.get('/api-usage', async (req, res) => {
  try {
    const { days = 30, provider } = req.query;
    
    let whereClause = `WHERE created_at >= CURRENT_DATE - INTERVAL '${parseInt(days)} days'`;
    const params = [];
    
    if (provider) {
      whereClause += ` AND provider = $${params.length + 1}`;
      params.push(provider);
    }

    // Общая статистика
    const totalStats = await query(`
      SELECT
        provider,
        COUNT(*) as total_requests,
        COUNT(*) FILTER (WHERE success = true) as successful_requests,
        COUNT(*) FILTER (WHERE success = false) as failed_requests,
        SUM(tokens_used) as total_tokens,
        SUM(cost_usd) as total_cost_usd,
        AVG(processing_time_ms) as avg_processing_time_ms
      FROM api_usage_logs
      ${whereClause}
      GROUP BY provider
      ORDER BY total_requests DESC
    `, params);

    // Последние ошибки
    const recentErrors = await query(`
      SELECT provider, error_message, created_at, COUNT(*) as error_count
      FROM api_usage_logs
      WHERE success = false AND created_at >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY provider, error_message, created_at
      ORDER BY created_at DESC
      LIMIT 10
    `);

    res.json({
      total_stats: totalStats.rows,
      recent_errors: recentErrors.rows,
      period_days: parseInt(days)
    });
  } catch (error) {
    console.error('Error fetching API usage stats:', error);
    res.status(500).json({ error: 'Ошибка получения статистики API' });
  }
});

/**
 * GET /api/moderation/prompts - Получить промпты модерации
 */
router.get('/prompts', async (req, res) => {
  try {
    const { provider, active_only = 'true' } = req.query;
    
    let whereClause = '';
    const params = [];
    
    if (active_only === 'true') {
      whereClause = 'WHERE is_active = true';
    }
    
    if (provider) {
      whereClause += whereClause ? ' AND' : 'WHERE';
      whereClause += ` provider = $${params.length + 1}`;
      params.push(provider);
    }

    const result = await query(`
      SELECT * FROM moderation_prompts
      ${whereClause}
      ORDER BY provider, prompt_type, created_at DESC
    `, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching prompts:', error);
    res.status(500).json({ error: 'Ошибка получения промптов' });
  }
});

/**
 * POST /api/moderation/prompts - Добавить или обновить промпт
 */
router.post('/prompts', async (req, res) => {
  try {
    const { provider, prompt_type, content } = req.body;

    if (!provider || !prompt_type || !content) {
      return res.status(400).json({ error: 'provider, prompt_type и content обязательны' });
    }

    // Проверяем, существует ли уже такой промпт
    const existing = await query(
      'SELECT id FROM moderation_prompts WHERE provider = $1 AND prompt_type = $2',
      [provider, prompt_type]
    );

    if (existing.rows.length > 0) {
      // Обновляем существующий
      await query(`
        UPDATE moderation_prompts
        SET content = $3, updated_at = CURRENT_TIMESTAMP
        WHERE provider = $1 AND prompt_type = $2
      `, [provider, prompt_type, content]);
    } else {
      // Создаем новый
      await query(`
        INSERT INTO moderation_prompts (provider, prompt_type, content)
        VALUES ($1, $2, $3)
      `, [provider, prompt_type, content]);
    }

    res.json({ success: true, message: 'Промпт сохранен' });
  } catch (error) {
    console.error('Error saving prompt:', error);
    res.status(500).json({ error: 'Ошибка сохранения промпта' });
  }
});

/**
 * GET /api/moderation/analyzed-messages - Получить проанализированные сообщения
 */
router.get('/analyzed-messages', async (req, res) => {
  try {
    const { page = 1, limit = 50, days = 7 } = req.query;
    const offset = (page - 1) * limit;
    
    let whereClause = `WHERE analysis_timestamp >= CURRENT_DATE - INTERVAL '${parseInt(days)} days'`;
    const params = [limit, offset];

    const result = await query(`
      SELECT
        id,
        telegram_id,
        username,
        message_text,
        is_spam,
        is_advertisement,
        contains_banned_words,
        detected_patterns,
        severity_score,
        recommended_action,
        ai_model_used,
        ai_confidence,
        tokens_used,
        cost_usd,
        analysis_timestamp
      FROM analyzed_messages
      ${whereClause}
      ORDER BY analysis_timestamp DESC
      LIMIT $1 OFFSET $2
    `, params);

    const countResult = await query(`
      SELECT COUNT(*) as total FROM analyzed_messages ${whereClause}
    `);

    res.json({
      data: result.rows,
      total: parseInt(countResult.rows[0].total),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Error fetching analyzed messages:', error);
    res.status(500).json({ error: 'Ошибка получения проанализированных сообщений' });
  }
});

/**
 * DELETE /api/moderation/analyzed-messages - Очистить историю проанализированных сообщений
 */
router.delete('/analyzed-messages', async (req, res) => {
  try {
    const result = await query('DELETE FROM analyzed_messages');
    
    res.json({
      success: true,
      message: 'История проанализированных сообщений очищена',
      deleted_count: result.rowCount
    });
  } catch (error) {
    console.error('Error clearing analyzed messages:', error);
    res.status(500).json({ error: 'Ошибка очистки истории сообщений' });
  }
});

/**
 * POST /api/moderation/analyze - Анализ сообщения с логированием
 */
router.post('/analyze', async (req, res) => {
  try {
    const { text, detectors = ['rule_based'] } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: 'text обязателен' });
    }

    const messageHash = crypto.createHash('sha256').update(text).digest('hex');
    const startTime = Date.now();
    
    // Обновляем конфигурацию детектора
    hybridDetector.updateConfig({ enabled_detectors: detectors });
    
    const result = await hybridDetector.checkSpam(text);
    const processingTime = Date.now() - startTime;

    // Логируем каждый использованный детектор
    for (const detectorResult of result.detector_results || []) {
      const provider = detectorResult.detector;
      const success = !detectorResult.details.error;
      
      // Примерная оценка токенов и стоимости
      let requestTokens = Math.ceil(text.length / 4); // примерно 4 символа = 1 токен
      let responseTokens = 10; // примерный ответ
      let costUsd = 0;
      
      if (provider === 'openai') {
        costUsd = (requestTokens * 0.0015 + responseTokens * 0.002) / 1000; // примерные цены OpenAI
      } else if (provider === 'huggingface') {
        costUsd = 0; // бесплатно до лимита
      }

      await query(`
        INSERT INTO api_usage_logs (
          provider, request_tokens, response_tokens, cost_usd, success,
          error_message, request_data, response_data, processing_time_ms,
          message_text_hash
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `, [
        provider,
        requestTokens,
        responseTokens,
        costUsd,
        success,
        detectorResult.details.error || null,
        JSON.stringify({ text_length: text.length, detector_config: detectors }),
        JSON.stringify(detectorResult.details),
        processingTime,
        messageHash
      ]);
    }

    res.json(result);
  } catch (error) {
    console.error('Error analyzing message:', error);
    res.status(500).json({ error: 'Ошибка анализа сообщения' });
  }
});

/**
 * GET /api/moderation/api-tokens - Получить API токены
 */
router.get('/api-tokens', async (req, res) => {
  try {
    const result = await query(`
      SELECT id, provider, description, is_active, last_used, created_at, updated_at
      FROM moderation_api_tokens
      ORDER BY provider, created_at DESC
    `);

    // Не возвращаем сами токены из соображений безопасности
    const tokens = result.rows.map(token => ({
      ...token,
      token: token.token ? '***' + token.token.slice(-4) : null
    }));

    res.json(tokens);
  } catch (error) {
    console.error('Error fetching API tokens:', error);
    res.status(500).json({ error: 'Ошибка получения API токенов' });
  }
});

/**
 * POST /api/moderation/api-tokens - Сохранить API токен
 */
router.post('/api-tokens', async (req, res) => {
  try {
    const { provider, token, description } = req.body;

    if (!provider || !token) {
      return res.status(400).json({ error: 'provider и token обязательны' });
    }

    if (!['proxyapi'].includes(provider)) {
      return res.status(400).json({ error: 'Недопустимый провайдер' });
    }

    // Проверяем, существует ли уже токен для этого провайдера
    const existing = await query(
      'SELECT id FROM moderation_api_tokens WHERE provider = $1',
      [provider]
    );

    if (existing.rows.length > 0) {
      // Обновляем существующий
      await query(`
        UPDATE moderation_api_tokens
        SET token = $2, description = $3, is_active = true, updated_at = CURRENT_TIMESTAMP
        WHERE provider = $1
      `, [provider, token, description]);
    } else {
      // Создаем новый
      await query(`
        INSERT INTO moderation_api_tokens (provider, token, description, is_active)
        VALUES ($1, $2, $3, true)
      `, [provider, token, description]);
    }

    res.json({ success: true, message: 'API токен сохранен' });
  } catch (error) {
    console.error('Error saving API token:', error);
    res.status(500).json({ error: 'Ошибка сохранения API токена' });
  }
});

/**
 * PUT /api/moderation/api-tokens/:id - Обновить API токен
 */
router.put('/api-tokens/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { token, description, is_active } = req.body;

    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (token !== undefined) {
      updates.push(`token = $${paramIndex++}`);
      params.push(token);
    }

    if (description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      params.push(description);
    }

    if (is_active !== undefined) {
      updates.push(`is_active = $${paramIndex++}`);
      params.push(is_active);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'Нет данных для обновления' });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    params.push(id);

    await query(`
      UPDATE moderation_api_tokens
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
    `, params);

    res.json({ success: true, message: 'API токен обновлен' });
  } catch (error) {
    console.error('Error updating API token:', error);
    res.status(500).json({ error: 'Ошибка обновления API токена' });
  }
});

/**
 * DELETE /api/moderation/api-tokens/:id - Удалить API токен
 */
router.delete('/api-tokens/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await query('DELETE FROM moderation_api_tokens WHERE id = $1', [id]);

    res.json({ success: true, message: 'API токен удален' });
  } catch (error) {
    console.error('Error deleting API token:', error);
    res.status(500).json({ error: 'Ошибка удаления API токена' });
  }
});

/**
 * POST /api/moderation/api-tokens/validate - Валидировать API токен (публичный endpoint)
 */
router.post('/api-tokens/validate', async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: 'token обязателен' });
    }

    let validationResult = {
      is_valid: false,
      provider: 'proxyapi',
      error_message: null,
      quota_info: null
    };

    // Тестируем соединение с ProxyAPI
    try {
      const response = await fetch('https://openai.api.proxyapi.ru/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'anthropic/claude-3-5-haiku-20241022',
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

    res.json(validationResult);
  } catch (error) {
    console.error('Error validating API token:', error);
    res.status(500).json({ error: 'Ошибка валидации API токена' });
  }
});

/**
 * GET /api/moderation/api-connection-status - Получить статус соединения с API
 */
router.get('/api-connection-status', async (req, res) => {
  try {
    // Получаем токен ProxyAPI из настроек модерации
    const settingsResult = await query(
      'SELECT setting_value FROM moderation_settings WHERE setting_key = $1',
      ['proxyapi_token']
    );

    const status = {
      provider: 'proxyapi',
      is_connected: false,
      last_check: new Date().toISOString(),
      error_message: null,
      response_time_ms: null
    };

    if (settingsResult.rows.length === 0 || !settingsResult.rows[0].setting_value) {
      status.error_message = 'ProxyAPI токен не настроен в настройках модерации';
      return res.json([status]);
    }

    const token = settingsResult.rows[0].setting_value;

    const startTime = Date.now();

    console.log(`🔍 MODERATION: Testing ProxyAPI connection with token: ${token.substring(0, 10)}...`);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const requestBody = {
        model: 'anthropic/claude-3-5-haiku-20241022',
        messages: [{ role: 'user', content: 'test' }],
        max_tokens: 10
      };

      console.log(`🔍 MODERATION: Making request to ProxyAPI with body:`, JSON.stringify(requestBody, null, 2));

      const response = await fetch('https://openai.api.proxyapi.ru/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      status.response_time_ms = Date.now() - startTime;
      status.is_connected = response.ok;
      
      console.log(`🔍 MODERATION: ProxyAPI response status: ${response.status}`);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.log(`❌ MODERATION: ProxyAPI error response:`, errorText);
        status.error_message = `HTTP ${response.status}: ${errorText}`;
      } else {
        console.log(`✅ MODERATION: ProxyAPI connection successful`);
      }
    } catch (error) {
      console.log(`❌ MODERATION: ProxyAPI connection error:`, error.message);
      if (error.name === 'AbortError') {
        status.error_message = 'Connection timeout (10s)';
      } else {
        status.error_message = error.message;
      }
      status.response_time_ms = Date.now() - startTime;
    }

    res.json([status]);
  } catch (error) {
    console.error('Error checking API connection status:', error);
    res.status(500).json({ error: 'Ошибка проверки статуса соединения' });
  }
});

/**
 * POST /api/moderation/api-connection-test - Тестировать соединение с конкретным API
 */
router.post('/api-connection-test', async (req, res) => {
  try {
    const { provider } = req.body;

    if (!provider) {
      return res.status(400).json({ error: 'provider обязателен' });
    }

    if (provider !== 'proxyapi') {
      return res.status(400).json({ error: 'Поддерживается только провайдер proxyapi' });
    }

    const settingsResult = await query(
      'SELECT setting_value FROM moderation_settings WHERE setting_key = $1',
      ['proxyapi_token']
    );

    if (settingsResult.rows.length === 0 || !settingsResult.rows[0].setting_value) {
      return res.status(404).json({ error: 'ProxyAPI токен не настроен в настройках модерации' });
    }

    const token = settingsResult.rows[0].setting_value;
    const status = {
      provider,
      is_connected: false,
      last_check: new Date().toISOString(),
      error_message: null,
      response_time_ms: null
    };

    const startTime = Date.now();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const response = await fetch('https://openai.api.proxyapi.ru/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'anthropic/claude-3-5-haiku-20241022',
          messages: [{ role: 'user', content: 'test connection' }],
          max_tokens: 10
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      status.response_time_ms = Date.now() - startTime;
      status.is_connected = response.ok;
      
      if (!response.ok) {
        const errorText = await response.text();
        status.error_message = `HTTP ${response.status}: ${errorText}`;
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        status.error_message = 'Connection timeout (15s)';
      } else {
        status.error_message = error.message;
      }
      status.response_time_ms = Date.now() - startTime;
    }

    res.json(status);
  } catch (error) {
    console.error('Error testing API connection:', error);
    res.status(500).json({ error: 'Ошибка тестирования соединения' });
  }
});

/**
 * GET /api/moderation/available-models - Получить доступные модели через ProxyAPI
 */
router.get('/available-models', async (req, res) => {
  try {
    // Получаем активный токен ProxyAPI из настроек модерации
    const settingsResult = await query(
      'SELECT setting_value FROM moderation_settings WHERE setting_key = $1',
      ['proxyapi_token']
    );

    if (settingsResult.rows.length === 0 || !settingsResult.rows[0].setting_value) {
      return res.status(404).json({
        error: 'ProxyAPI токен не настроен в настройках модерации',
        models: []
      });
    }

    const token = settingsResult.rows[0].setting_value;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch('https://openai.api.proxyapi.ru/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        return res.status(response.status).json({
          error: `ProxyAPI error: ${response.status} - ${errorText}`,
          models: []
        });
      }

      const data = await response.json();
      
      // Фильтруем и форматируем модели для удобства использования
      const models = (data.data || []).map(model => ({
        id: model.id,
        name: model.id,
        provider: model.id.split('/')[0] || 'unknown',
        description: model.description || `${model.id} model`,
        context_length: model.context_length || null,
        pricing: model.pricing || null
      }));

      // Сортируем по провайдерам и названиям
      models.sort((a, b) => {
        if (a.provider !== b.provider) {
          return a.provider.localeCompare(b.provider);
        }
        return a.name.localeCompare(b.name);
      });

      res.json({
        success: true,
        models,
        total: models.length,
        providers: [...new Set(models.map(m => m.provider))].sort()
      });

    } catch (fetchError) {
      console.error('Error fetching models from ProxyAPI:', fetchError);
      res.status(500).json({
        error: `Connection error: ${fetchError.message}`,
        models: []
      });
    }

  } catch (error) {
    console.error('Error getting available models:', error);
    res.status(500).json({
      error: 'Ошибка получения доступных моделей',
      models: []
    });
  }
});

// Экспортируем роутер и детектор для использования в других модулях
module.exports = router;
module.exports.SpamDetector = SpamDetector;
module.exports.spamDetector = spamDetector;