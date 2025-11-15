const axios = require('axios');
const crypto = require('crypto');

/**
 * Детектор спама на основе Hugging Face модели (бесплатно)
 */
class HuggingFaceSpamDetector {
  constructor(apiKey, logFunction = null) {
    this.apiKey = apiKey; // Бесплатный ключ от HF
    this.baseUrl = 'https://api-inference.huggingface.co/models';
    this.logFunction = logFunction;
  }

  async checkSpam(messageText, telegramId = null) {
    const startTime = Date.now();
    const messageHash = crypto.createHash('sha256').update(messageText).digest('hex');
    let requestTokens = Math.ceil(messageText.length / 4);
    let responseTokens = 10;
    let success = false;
    let errorMessage = null;
    let responseData = null;

    try {
      // Используем модель для детекции токсичности на русском
      const response = await axios.post(
        `${this.baseUrl}/unitary/toxic-bert`,
        { inputs: messageText },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const result = response.data[0];
      const toxicScore = result.find(r => r.label === 'TOXIC')?.score || 0;
      
      responseData = {
        is_spam: toxicScore > 0.7,
        confidence: toxicScore > 0.9 ? 'high' : toxicScore > 0.5 ? 'medium' : 'low',
        toxicity_score: toxicScore,
        provider: 'huggingface'
      };
      
      success = true;
      return responseData;
    } catch (error) {
      console.error('HuggingFace check failed:', error);
      errorMessage = error.message;
      responseData = {
        is_spam: false,
        confidence: 'unknown',
        provider: 'huggingface',
        error: error.message
      };
      return responseData;
    } finally {
      // Логируем запрос если есть функция логирования
      if (this.logFunction) {
        const processingTime = Date.now() - startTime;
        this.logFunction({
          provider: 'huggingface',
          endpoint: 'unitary/toxic-bert',
          request_tokens: requestTokens,
          response_tokens: responseTokens,
          cost_usd: 0, // HuggingFace бесплатно до лимита
          success: success,
          error_message: errorMessage,
          request_data: { text_length: messageText.length },
          response_data: responseData,
          processing_time_ms: Date.now() - startTime,
          telegram_id: telegramId,
          message_text_hash: messageHash
        });
      }
    }
  }
}

/**
 * Детектор спама через OpenAI Moderation API (очень дешево)
 */
class OpenAIModerationDetector {
  constructor(apiKey, logFunction = null) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://api.openai.com/v1/moderations';
    this.logFunction = logFunction;
  }

  async checkSpam(messageText, telegramId = null) {
    const startTime = Date.now();
    const messageHash = crypto.createHash('sha256').update(messageText).digest('hex');
    let requestTokens = Math.ceil(messageText.length / 4);
    let responseTokens = 5;
    let success = false;
    let errorMessage = null;
    let responseData = null;

    try {
      const response = await axios.post(
        this.baseUrl,
        { input: messageText },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const result = response.data.results[0];
      const categories = result.categories;
      const scores = result.category_scores;

      // Проверяем на спам/рекламу
      const isSpam = categories.spam ||
                     categories.harassment ||
                     categories['harassment/threatening'] ||
                     scores.spam > 0.8;

      responseData = {
        is_spam: isSpam,
        confidence: scores.spam > 0.9 ? 'high' : scores.spam > 0.5 ? 'medium' : 'low',
        categories: Object.keys(categories).filter(key => categories[key]),
        scores: scores,
        provider: 'openai'
      };

      success = true;
      return responseData;
    } catch (error) {
      console.error('OpenAI moderation check failed:', error);
      errorMessage = error.message;
      responseData = {
        is_spam: false,
        confidence: 'unknown',
        provider: 'openai',
        error: error.message
      };
      return responseData;
    } finally {
      // Логируем запрос если есть функция логирования
      if (this.logFunction) {
        const processingTime = Date.now() - startTime;
        const costUsd = (requestTokens * 0.0015 + responseTokens * 0.002) / 1000; // примерные цены OpenAI
        this.logFunction({
          provider: 'openai',
          endpoint: 'moderations',
          request_tokens: requestTokens,
          response_tokens: responseTokens,
          cost_usd: costUsd,
          success: success,
          error_message: errorMessage,
          request_data: { text_length: messageText.length },
          response_data: responseData,
          processing_time_ms: processingTime,
          telegram_id: telegramId,
          message_text_hash: messageHash
        });
      }
    }
  }
}

/**
 * Простой локальный детектор на основе правил (полностью бесплатно)
 */
class RuleBasedSpamDetector {
  constructor(logFunction = null) {
    this.logFunction = logFunction;
    // Расширенные паттерны для русского языка
    this.spamPatterns = [
      // Реклама и продажи
      /купи[тл][еюь]?|продам|продаю|продается|скидка|акция|промокод|распродажа/gi,
      /заработок|доход|инвестиции|криптовалюта|биткоин|форекс|трейдинг/gi,
      /кредит|займ|деньги в долг|быстрые деньги|легкие деньги/gi,
      
      // Подозрительные ссылки
      /bit\.ly|tinyurl|goo\.gl|t\.co|короткая ссылка/gi,
      
      // Спам фразы
      /жми сюда|переходи по ссылке|регистрируйся|подписывайся|лайкни/gi,
      /100% гарантия|без обмана|проверено|работает|реально/gi,
      
      // Контакты
      /\+7\d{10}|8\d{10}|whatsapp|telegram|viber|написать в лс/gi,
      
      // Повторяющиеся символы (признак спама)
      /(.)\1{4,}/g,
      
      // Много эмодзи подряд
      /[\u{1F600}-\u{1F64F}]{3,}/gu
    ];

    this.suspiciousWords = [
      'млм', 'сетевой маркетинг', 'пассивный доход', 'финансовая пирамида',
      'удаленная работа', 'работа на дому', 'легкий заработок'
    ];
  }

  async checkSpam(messageText, telegramId = null) {
    const startTime = Date.now();
    const messageHash = crypto.createHash('sha256').update(messageText).digest('hex');
    let spamScore = 0;
    const detectedPatterns = [];

    // Проверяем паттерны
    for (const pattern of this.spamPatterns) {
      if (pattern.test(messageText)) {
        spamScore += 2;
        detectedPatterns.push(`Pattern: ${pattern.source}`);
      }
    }

    // Проверяем подозрительные слова
    const lowerText = messageText.toLowerCase();
    for (const word of this.suspiciousWords) {
      if (lowerText.includes(word)) {
        spamScore += 1;
        detectedPatterns.push(`Suspicious word: ${word}`);
      }
    }

    // Проверяем длину и структуру
    if (messageText.length > 500) spamScore += 1;
    if (messageText.split('\n').length > 10) spamScore += 1;
    
    // Проверяем на CAPS LOCK
    const capsRatio = (messageText.match(/[A-ZА-Я]/g) || []).length / messageText.length;
    if (capsRatio > 0.5 && messageText.length > 20) {
      spamScore += 2;
      detectedPatterns.push('Excessive CAPS');
    }

    const isSpam = spamScore >= 3;
    
    const responseData = {
      is_spam: isSpam,
      confidence: spamScore >= 5 ? 'high' : spamScore >= 3 ? 'medium' : 'low',
      spam_score: spamScore,
      detected_patterns: detectedPatterns,
      provider: 'rule_based'
    };

    // Логируем запрос если есть функция логирования
    if (this.logFunction) {
      const processingTime = Date.now() - startTime;
      this.logFunction({
        provider: 'rule_based',
        endpoint: 'local_analysis',
        request_tokens: 0,
        response_tokens: 0,
        cost_usd: 0, // Локальный анализ бесплатный
        success: true,
        error_message: null,
        request_data: { text_length: messageText.length },
        response_data: responseData,
        processing_time_ms: processingTime,
        telegram_id: telegramId,
        message_text_hash: messageHash
      });
    }
    
    return responseData;
  }
}

/**
 * Yandex SpeechSense API (российский, есть бесплатный лимит)
 */
class YandexModerationDetector {
  constructor(apiKey, folderId, logFunction = null) {
    this.apiKey = apiKey;
    this.folderId = folderId;
    this.baseUrl = 'https://speechsense.api.cloud.yandex.net/speechsense/v1';
    this.logFunction = logFunction;
  }

  async checkSpam(messageText, telegramId = null) {
    const startTime = Date.now();
    const messageHash = crypto.createHash('sha256').update(messageText).digest('hex');
    let requestTokens = Math.ceil(messageText.length / 4);
    let responseTokens = 8;
    let success = false;
    let errorMessage = null;
    let responseData = null;

    try {
      // Примерный запрос к Yandex SpeechSense
      const response = await axios.post(
        `${this.baseUrl}/text/analyze`,
        {
          text: messageText,
          features: ['toxicity', 'spam']
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'x-folder-id': this.folderId,
            'Content-Type': 'application/json'
          }
        }
      );

      const result = response.data;
      const toxicityScore = result.toxicity?.score || 0;
      const spamScore = result.spam?.score || 0;

      responseData = {
        is_spam: spamScore > 0.7 || toxicityScore > 0.8,
        confidence: Math.max(spamScore, toxicityScore) > 0.9 ? 'high' : 'medium',
        toxicity_score: toxicityScore,
        spam_score: spamScore,
        provider: 'yandex'
      };

      success = true;
      return responseData;
    } catch (error) {
      console.error('Yandex moderation check failed:', error);
      errorMessage = error.message;
      responseData = {
        is_spam: false,
        confidence: 'unknown',
        provider: 'yandex',
        error: error.message
      };
      return responseData;
    } finally {
      // Логируем запрос если есть функция логирования
      if (this.logFunction) {
        const processingTime = Date.now() - startTime;
        this.logFunction({
          provider: 'yandex',
          endpoint: 'text/analyze',
          request_tokens: requestTokens,
          response_tokens: responseTokens,
          cost_usd: 0, // Yandex имеет бесплатный лимит
          success: success,
          error_message: errorMessage,
          request_data: { text_length: messageText.length },
          response_data: responseData,
          processing_time_ms: processingTime,
          telegram_id: telegramId,
          message_text_hash: messageHash
        });
      }
    }
  }
}

module.exports = {
  HuggingFaceSpamDetector,
  OpenAIModerationDetector,
  RuleBasedSpamDetector,
  YandexModerationDetector
};