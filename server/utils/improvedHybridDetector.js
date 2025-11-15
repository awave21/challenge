const {
  HuggingFaceSpamDetector,
  OpenAIModerationDetector,
  RuleBasedSpamDetector,
  YandexModerationDetector
} = require('./freeSpamDetectors');

/**
 * Улучшенный гибридный детектор спама с бесплатными API
 */
class ImprovedHybridSpamDetector {
  constructor(config = {}) {
    this.config = {
      // Приоритет детекторов (чем выше число, тем больше вес)
      weights: {
        rule_based: 3,      // Локальные правила - основа
        huggingface: 2,     // HF модели - хорошее дополнение
        openai: 4,          // OpenAI - самый точный, но платный
        yandex: 2           // Yandex - российский, есть лимиты
      },
      
      // Пороги для принятия решения
      thresholds: {
        spam: 0.6,          // Порог для определения спама
        high_confidence: 0.8 // Порог для высокой уверенности
      },
      
      // Настройки API
      apis: {
        huggingface_key: config.huggingface_key,
        openai_key: config.openai_key,
        yandex_key: config.yandex_key,
        yandex_folder: config.yandex_folder
      },
      
      // Какие детекторы использовать
      enabled_detectors: config.enabled_detectors || ['rule_based', 'huggingface']
    };

    this.detectors = {};
    this.initializeDetectors();
  }

  initializeDetectors() {
    // Локальный детектор всегда включен
    this.detectors.rule_based = new RuleBasedSpamDetector();

    // Инициализируем внешние API только если есть ключи
    if (this.config.apis.huggingface_key && this.config.enabled_detectors.includes('huggingface')) {
      this.detectors.huggingface = new HuggingFaceSpamDetector(this.config.apis.huggingface_key);
    }

    if (this.config.apis.openai_key && this.config.enabled_detectors.includes('openai')) {
      this.detectors.openai = new OpenAIModerationDetector(this.config.apis.openai_key);
    }

    if (this.config.apis.yandex_key && this.config.enabled_detectors.includes('yandex')) {
      this.detectors.yandex = new YandexModerationDetector(
        this.config.apis.yandex_key,
        this.config.apis.yandex_folder
      );
    }
  }

  async checkSpam(messageText, options = {}) {
    const results = {};
    const errors = [];
    
    // Запускаем все доступные детекторы параллельно
    const detectorPromises = Object.entries(this.detectors).map(async ([name, detector]) => {
      try {
        const result = await detector.checkSpam(messageText);
        results[name] = result;
      } catch (error) {
        errors.push({ detector: name, error: error.message });
        console.error(`Detector ${name} failed:`, error);
      }
    });

    await Promise.allSettled(detectorPromises);

    // Анализируем результаты
    return this.analyzeResults(results, errors, messageText);
  }

  analyzeResults(results, errors, messageText) {
    let totalScore = 0;
    let totalWeight = 0;
    const detectorResults = [];

    // Вычисляем взвешенную оценку
    for (const [detectorName, result] of Object.entries(results)) {
      if (!result || result.error) continue;

      const weight = this.config.weights[detectorName] || 1;
      let score = 0;

      // Нормализуем оценки разных детекторов к шкале 0-1
      if (result.is_spam) {
        switch (result.confidence) {
          case 'high': score = 0.9; break;
          case 'medium': score = 0.7; break;
          case 'low': score = 0.5; break;
          default: score = 0.6;
        }
      } else {
        score = Math.max(0, (result.spam_score || result.toxicity_score || 0) / 10);
      }

      totalScore += score * weight;
      totalWeight += weight;

      detectorResults.push({
        detector: detectorName,
        is_spam: result.is_spam,
        confidence: result.confidence,
        score: score,
        weight: weight,
        details: result
      });
    }

    const finalScore = totalWeight > 0 ? totalScore / totalWeight : 0;
    const isSpam = finalScore >= this.config.thresholds.spam;
    const confidence = finalScore >= this.config.thresholds.high_confidence ? 'high' :
                      finalScore >= 0.4 ? 'medium' : 'low';

    // Определяем серьезность для совместимости с существующей системой
    let severity = Math.round(finalScore * 10);
    if (severity > 10) severity = 10;

    // Определяем действие на основе серьезности
    let action = 'none';
    if (severity >= 8) action = 'ban';
    else if (severity >= 6) action = 'mute';
    else if (severity >= 4) action = 'warn';

    return {
      is_spam: isSpam,
      confidence: confidence,
      final_score: finalScore,
      severity: severity,
      action: action,
      
      // Детальная информация
      detector_results: detectorResults,
      errors: errors,
      
      // Статистика
      detectors_used: Object.keys(results).length,
      detectors_available: Object.keys(this.detectors).length,
      
      // Рекомендации
      recommendations: this.generateRecommendations(finalScore, detectorResults),
      
      // Мета-информация
      message_length: messageText.length,
      timestamp: new Date().toISOString(),
      version: '2.0'
    };
  }

  generateRecommendations(finalScore, detectorResults) {
    const recommendations = [];

    if (finalScore >= 0.8) {
      recommendations.push('Высокая вероятность спама - рекомендуется блокировка');
    } else if (finalScore >= 0.6) {
      recommendations.push('Подозрительное сообщение - требует модерации');
    } else if (finalScore >= 0.3) {
      recommendations.push('Возможный спам - рекомендуется предупреждение');
    }

    // Анализируем согласованность детекторов
    const spamDetections = detectorResults.filter(r => r.is_spam).length;
    const totalDetections = detectorResults.length;
    
    if (totalDetections > 1) {
      const agreement = spamDetections / totalDetections;
      if (agreement === 1) {
        recommendations.push('Все детекторы согласны - высокая надежность');
      } else if (agreement === 0) {
        recommendations.push('Детекторы не согласны - требует ручной проверки');
      } else {
        recommendations.push(`Частичное согласие детекторов (${Math.round(agreement * 100)}%)`);
      }
    }

    return recommendations;
  }

  // Метод для обновления конфигурации на лету
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    this.initializeDetectors();
  }

  // Получить статистику работы детекторов
  getStats() {
    return {
      available_detectors: Object.keys(this.detectors),
      enabled_detectors: this.config.enabled_detectors,
      weights: this.config.weights,
      thresholds: this.config.thresholds
    };
  }
}

module.exports = ImprovedHybridSpamDetector;