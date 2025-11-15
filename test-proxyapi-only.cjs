#!/usr/bin/env node

/**
 * Тест системы модерации только через ProxyAPI
 */

const { Pool } = require('pg');

// Подключение к базе данных
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'challengearsenbot',
  password: process.env.DB_PASSWORD || 'secure_postgres_password_2024',
  port: process.env.DB_PORT || 5432,
});

async function testProxyApiModeration() {
  console.log('🧪 Тестирование модерации только через ProxyAPI...\n');

  const testMessages = [
    {
      text: "Привет! Как дела? #тест",
      expected: "clean",
      description: "Обычное сообщение"
    },
    {
      text: "СРОЧНО! ЗАРАБОТОК БЕЗ ВЛОЖЕНИЙ! ПЕРЕХОДИ ПО ССЫЛКЕ!",
      expected: "spam",
      description: "Спам сообщение"
    },
    {
      text: "Продаю iPhone 15 Pro дешево! Звоните +7-999-123-45-67",
      expected: "advertisement",
      description: "Реклама с телефоном"
    },
    {
      text: "Блять, какой же ты пидор!",
      expected: "banned_words",
      description: "Мат"
    }
  ];

  try {
    // Проверяем настройки AI модерации
    const settingsResult = await pool.query(`
      SELECT setting_key, setting_value
      FROM moderation_settings
      WHERE setting_key IN ('ai_moderation_enabled', 'proxyapi_token', 'ai_moderation_model')
    `);
    
    const settings = {};
    settingsResult.rows.forEach(row => {
      settings[row.setting_key] = row.setting_value;
    });
    
    console.log('⚙️ Настройки модерации:');
    console.log(`   AI модерация: ${settings.ai_moderation_enabled || 'не настроено'}`);
    console.log(`   ProxyAPI токен: ${settings.proxyapi_token ? 'настроен' : 'не настроен'}`);
    console.log(`   AI модель: ${settings.ai_moderation_model || 'не выбрана'}\n`);
    
    if (settings.ai_moderation_enabled !== 'true') {
      console.log('❌ AI модерация отключена. Включите её в настройках.');
      return;
    }
    
    if (!settings.proxyapi_token) {
      console.log('❌ ProxyAPI токен не настроен.');
      return;
    }
    
    if (!settings.ai_moderation_model) {
      console.log('❌ AI модель не выбрана.');
      return;
    }

    // Тестируем ProxyAPI напрямую
    const ProxyApiDetector = require('./server/utils/proxyApiDetector');
    const proxyApi = new ProxyApiDetector(settings.proxyapi_token);
    
    for (const testCase of testMessages) {
      console.log(`📝 Тестируем: "${testCase.text}"`);
      console.log(`   Ожидается: ${testCase.expected} (${testCase.description})`);
      
      try {
        const result = await proxyApi.analyzeMessage(testCase.text, settings.ai_moderation_model);
        
        console.log(`   Результат AI:`);
        console.log(`     Спам: ${result.isSpam}`);
        console.log(`     Реклама: ${result.isAdvertisement}`);
        console.log(`     Мат: ${result.containsBannedWords}`);
        console.log(`     Серьезность: ${result.severity}`);
        console.log(`     Причины: ${result.reasons.join(', ')}`);
        console.log(`     Рекомендация: ${result.recommendedAction}`);
        console.log(`     Уверенность: ${result.confidence}%`);
        console.log(`     Токенов: ${result.tokensUsed}`);
        
        // Проверяем соответствие ожиданиям
        let matches = false;
        switch (testCase.expected) {
          case 'clean':
            matches = !result.isSpam && !result.isAdvertisement && !result.containsBannedWords;
            break;
          case 'spam':
            matches = result.isSpam;
            break;
          case 'advertisement':
            matches = result.isAdvertisement;
            break;
          case 'banned_words':
            matches = result.containsBannedWords;
            break;
        }
        
        console.log(`   ${matches ? '✅' : '❌'} ${matches ? 'Соответствует ожиданиям' : 'НЕ соответствует ожиданиям'}`);
        
      } catch (error) {
        console.log(`   ❌ Ошибка: ${error.message}`);
      }
      
      console.log('');
    }
    
  } catch (error) {
    console.error('❌ Ошибка тестирования:', error);
  } finally {
    await pool.end();
  }
}

// Запускаем тест
testProxyApiModeration().catch(console.error);