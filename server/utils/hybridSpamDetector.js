const AkismetSpamDetector = require('./akismetSpamDetector');
const { HuggingFaceSpamDetector, OpenAIModerationDetector, YandexModerationDetector } = require('./freeSpamDetectors');
const ProxyApiDetector = require('./proxyApiDetector');
const { query } = require('../config/database');

class HybridSpamDetector {
  constructor() {
    this.patterns = new Map();
    this.settings = new Map();
    this.akismet = null;
    this.huggingFace = new HuggingFaceSpamDetector();
    this.openAI = new OpenAIModerationDetector();
    this.yandex = new YandexModerationDetector();
    this.proxyApi = new ProxyApiDetector();
    this.loadPatterns();
    this.loadSettings();
    this.initializeExternalAPIs();
  }

  // Функция для логирования использования API
  async logApiUsage(data) {
    try {
      await query(`
        INSERT INTO api_usage_logs
        (provider, endpoint, request_data, response_data, tokens_used, cost_usd, success, error_message, processing_time_ms)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [
        data.provider,
        data.endpoint,
        JSON.stringify(data.request_data),
        JSON.stringify(data.response_data),
        data.tokens_used || 0,
        data.cost_usd || 0,
        data.success,
        data.error_message || null,
        data.processing_time_ms || 0
      ]);
    } catch (error) {
      console.error('Failed to log API usage:', error);
    }
  }

  async initializeExternalAPIs() {
    // Инициализируем Akismet если есть ключ
    const akismetKey = process.env.AKISMET_API_KEY;
    const blogUrl = process.env.BLOG_URL || 'https://challengearsenbot.integration-ai.ru';
    
    if (akismetKey) {
      this.akismet = new AkismetSpamDetector(akismetKey, blogUrl);
      const isValid = await this.akismet.verifyKey();
      if (isValid) {
        console.log('✅ Akismet API initialized successfully');
      } else {
        console.warn('⚠️ Akismet API key is invalid');
        this.akismet = null;
      }
    }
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
        }
        this.settings.set(setting.setting_key, value);
      }
    } catch (error) {
      console.error('Failed to load moderation settings:', error);
    }
  }

  async checkMessageLocal(messageText) {
    const detectedPatterns = [];
    let severityScore = 0;
    let isSpam = false;
    let isAdvertisement = false;
    let containsBannedWords = false;

    // Проверяем ключевые слова
    const keywordPatterns = this.patterns.get('keyword') || [];
    for (const pattern of keywordPatterns) {
      try {
        const regex = new RegExp(pattern.value, 'gi');
        if (regex.test(messageText)) {
          detectedPatterns.push(pattern.description || 'нарушение правил');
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

    return {
      is_spam: isSpam || severityScore >= 3,
      is_advertisement: isAdvertisement,
      contains_banned_words: containsBannedWords,
      detected_patterns: detectedPatterns,
      severity_score: severityScore,
      provider: 'local'
    };
  }

  async checkMessage(messageText, telegramId, username) {
    if (!messageText || typeof messageText !== 'string') {
      return {
        is_spam: false,
        is_advertisement: false,
        contains_banned_words: false,
        detected_patterns: [],
        severity_score: 0,
        recommended_action: 'none',
        bypass_whitelist: false,
        providers_used: []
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
        bypass_whitelist: true,
        providers_used: []
      };
    }

    const results = [];
    const allDetectedPatterns = [];
    let totalSeverityScore = 0;
    let finalIsSpam = false;
    let finalIsAdvertisement = false;
    let finalContainsBannedWords = false;

    // 1. Локальная проверка
    const localResult = await this.checkMessageLocal(messageText);
    results.push({ provider: 'local', ...localResult });
    allDetectedPatterns.push(...localResult.detected_patterns);
    totalSeverityScore += localResult.severity_score;
    
    if (localResult.is_spam) finalIsSpam = true;
    if (localResult.is_advertisement) finalIsAdvertisement = true;
    if (localResult.contains_banned_words) finalContainsBannedWords = true;

    // 2. HuggingFace проверка (если включена)
    if (this.settings.get('huggingface_enabled')) {
      try {
        const hfResult = await this.huggingFace.analyzeMessage(messageText, this.logApiUsage.bind(this));
        results.push({ provider: 'huggingface', ...hfResult });
        
        if (hfResult.isSpam) {
          finalIsSpam = true;
          allDetectedPatterns.push('токсичный контент');
          totalSeverityScore += Math.floor(hfResult.confidence * 4);
        }
      } catch (error) {
        console.warn('HuggingFace check failed:', error);
      }
    }

    // 3. OpenAI проверка (если включена)
    if (this.settings.get('openai_enabled')) {
      try {
        const openAIResult = await this.openAI.analyzeMessage(messageText, this.logApiUsage.bind(this));
        results.push({ provider: 'openai', ...openAIResult });
        
        if (openAIResult.isSpam) {
          finalIsSpam = true;
          allDetectedPatterns.push(...(openAIResult.reasons || ['нарушение правил']));
          totalSeverityScore += Math.floor(openAIResult.confidence * 4);
        }
      } catch (error) {
        console.warn('OpenAI check failed:', error);
      }
    }

    // 4. Yandex проверка (если включена)
    if (this.settings.get('yandex_enabled')) {
      try {
        const yandexResult = await this.yandex.analyzeMessage(messageText, this.logApiUsage.bind(this));
        results.push({ provider: 'yandex', ...yandexResult });
        
        if (yandexResult.isSpam) {
          finalIsSpam = true;
          allDetectedPatterns.push(...(yandexResult.reasons || ['подозрительный контент']));
          totalSeverityScore += Math.floor(yandexResult.confidence * 4);
        }
      } catch (error) {
        console.warn('Yandex check failed:', error);
      }
    }

    // 5. Akismet проверка (если доступна)
    if (this.akismet) {
      try {
        const akismetResult = await this.akismet.checkSpam({
          message_text: messageText,
          username: username,
          user_ip: '127.0.0.1'
        });

        results.push({ provider: 'akismet', ...akismetResult });
        
        if (akismetResult.is_spam) {
          finalIsSpam = true;
          allDetectedPatterns.push('спам-контент');
          totalSeverityScore += akismetResult.should_discard ? 4 : 2;
        }
      } catch (error) {
        console.warn('Akismet check failed:', error);
      }
    }

    // Определяем рекомендуемое действие на основе общего счета
    let recommendedAction = 'none';
    if (totalSeverityScore >= 8) {
      recommendedAction = 'ban';
    } else if (totalSeverityScore >= 6) {
      recommendedAction = 'review';
    } else if (totalSeverityScore >= 4) {
      recommendedAction = 'mute';
    } else if (totalSeverityScore >= 2) {
      recommendedAction = 'warning';
    }

    return {
      is_spam: finalIsSpam,
      is_advertisement: finalIsAdvertisement,
      contains_banned_words: finalContainsBannedWords,
      detected_patterns: allDetectedPatterns,
      severity_score: totalSeverityScore,
      recommended_action: recommendedAction,
      bypass_whitelist: isWhitelisted,
      providers_used: results.map(r => r.provider),
      detailed_results: results
    };
  }

  async submitFeedback(messageText, username, isSpam) {
    // Отправляем обратную связь в Akismet для улучшения качества
    if (this.akismet) {
      const messageData = {
        message_text: messageText,
        username: username,
        user_ip: '127.0.0.1'
      };

      if (isSpam) {
        await this.akismet.submitSpam(messageData);
      } else {
        await this.akismet.submitHam(messageData);
      }
    }
  }
}

module.exports = HybridSpamDetector;