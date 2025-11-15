const axios = require('axios');
const { query } = require('../config/database');

class ProxyApiDetector {
  constructor(apiKey = null) {
    this.baseUrl = 'https://openai.api.proxyapi.ru/v1';
    this.apiKey = apiKey;
    this.defaultHeaders = null; // Будем устанавливать динамически
  }

  async getApiKey() {
    if (this.apiKey) {
      return this.apiKey;
    }

    // Получаем токен из настроек модерации
    const result = await query(
      'SELECT setting_value FROM moderation_settings WHERE setting_key = $1',
      ['proxyapi_token']
    );

    if (result.rows.length === 0 || !result.rows[0].setting_value) {
      throw new Error('ProxyAPI token not configured in moderation settings');
    }

    return result.rows[0].setting_value;
  }

  async getHeaders() {
    const apiKey = await this.getApiKey();
    return {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    };
  }

  // Все модели используют единый эндпоинт согласно документации ProxyAPI
  getUrlForModel(model) {
    return this.baseUrl;
  }

  async analyzeMessage(messageText, model, logApiUsage) {
    const startTime = Date.now();
    let success = false;
    let errorMessage = null;
    let responseData = null;
    let tokensUsed = 0;

    try {
      const headers = await this.getHeaders();
      const prompt = `Проанализируй следующее сообщение на предмет спама, рекламы и нарушений:

Сообщение: "${messageText}"

Ответь в формате JSON:
{
  "is_spam": boolean,
  "is_advertisement": boolean,
  "contains_banned_words": boolean,
  "confidence": number (0-1),
  "reasons": ["причина1", "причина2"],
  "severity": number (1-10),
  "recommended_action": "none|warning|mute|review|ban"
}

Критерии серьезности (1-10):
1-3: Легкие нарушения (простая реклама без агрессии)
4-6: Средние нарушения (агрессивная реклама, спам, множественные контакты)
7-10: Серьезные нарушения (мошенничество, угрозы, массовый спам)

Типы нарушений:
- Спам: повторяющиеся символы, бессмысленный текст, флуд
- Реклама: продвижение товаров/услуг, контактные данные, призывы к покупке
- Запрещенные слова: мат, оскорбления, угрозы
- Мошенничество: обман, лохотрон, подозрительные схемы

ВАЖНО: Сообщения с серьезностью 4+ попадают в очередь модерации!`;

      const requestData = {
        model: model,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 200,
        temperature: 0.1
      };

      const response = await axios.post(`${this.baseUrl}/chat/completions`, requestData, {
        headers: headers,
        timeout: 30000
      });

      responseData = response.data;
      success = true;

      // Извлекаем токены из ответа
      if (responseData.usage) {
        tokensUsed = responseData.usage.total_tokens || 0;
      }

      // Парсим JSON ответ от модели
      let analysisResult;
      try {
        const content = responseData.choices[0].message.content;
        // Ищем JSON в ответе
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          analysisResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch (parseError) {
        console.warn('Failed to parse AI response as JSON:', parseError);
        // Fallback анализ по ключевым словам в ответе
        const content = responseData.choices[0].message.content.toLowerCase();
        analysisResult = {
          is_spam: content.includes('спам') || content.includes('spam'),
          is_advertisement: content.includes('реклам') || content.includes('advertisement'),
          contains_banned_words: content.includes('мат') || content.includes('оскорбл'),
          confidence: 0.5,
          reasons: ['AI analysis'],
          severity: 2,
          recommended_action: 'review'
        };
      }

      // Логируем использование API
      if (logApiUsage) {
        await logApiUsage({
          provider: 'proxyapi',
          endpoint: '/chat/completions',
          request_data: requestData,
          response_data: responseData,
          tokens_used: tokensUsed,
          cost_usd: this.calculateCost(model, tokensUsed),
          success: true,
          processing_time_ms: Date.now() - startTime
        });
      }

      return {
        isSpam: analysisResult.is_spam || false,
        isAdvertisement: analysisResult.is_advertisement || false,
        containsBannedWords: analysisResult.contains_banned_words || false,
        confidence: analysisResult.confidence || 0,
        reasons: analysisResult.reasons || [],
        severity: analysisResult.severity || 1,
        recommendedAction: analysisResult.recommended_action || 'none',
        model: model,
        tokensUsed: tokensUsed
      };

    } catch (error) {
      success = false;
      errorMessage = error.message;

      // Логируем ошибку
      if (logApiUsage) {
        await logApiUsage({
          provider: 'proxyapi',
          endpoint: '/chat/completions',
          request_data: { model, message: messageText },
          response_data: null,
          tokens_used: 0,
          cost_usd: 0,
          success: false,
          error_message: errorMessage,
          processing_time_ms: Date.now() - startTime
        });
      }

      throw error;
    }
  }

  // Примерный расчет стоимости (нужно будет уточнить для каждой модели)
  calculateCost(model, tokens) {
    // Примерные цены за 1K токенов
    const pricing = {
      'anthropic/claude-3-5-sonnet-latest': 0.003,
      'anthropic/claude-3-5-haiku-latest': 0.00025,
      'openai/gpt-4o': 0.005,
      'openai/gpt-4o-mini': 0.00015,
      'meta-llama/llama-3.1-8b-instruct:free': 0,
      'google/gemini-flash-1.5': 0.00075
    };

    const pricePerToken = (pricing[model] || 0.001) / 1000;
    return tokens * pricePerToken;
  }

  async getAvailableModels() {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseUrl}/models`, {
        headers: headers,
        timeout: 10000
      });

      return response.data.data || [];
    } catch (error) {
      console.error('Failed to fetch available models:', error);
      throw error;
    }
  }
}

module.exports = ProxyApiDetector;