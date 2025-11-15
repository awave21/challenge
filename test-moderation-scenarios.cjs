const axios = require('axios');

// Конфигурация
const WEBHOOK_URL = 'http://localhost:3001/api/telegram/webhook';
const CALLBACK_URL = 'http://localhost:3001/api/telegram/callback';

// Тестовые сценарии сообщений
const testMessages = [
  {
    name: "Обычное сообщение с хештегом",
    message: "Привет всем! #тест",
    expected: "Должно обработаться как хештег, начислиться баллы"
  },
  {
    name: "Спам сообщение",
    message: "ААААААААААААААААААААААА!!!!!!!!!!!!",
    expected: "Должно попасть в модерацию как спам"
  },
  {
    name: "Рекламное сообщение",
    message: "Продам iPhone 15 дешево! Звоните +7999123456",
    expected: "Должно попасть в модерацию как реклама"
  },
  {
    name: "Сообщение с матом",
    message: "Какой же ты дурак",
    expected: "Должно попасть в модерацию как мат"
  },
  {
    name: "Хештег + нарушение",
    message: "Продам диван #мебель",
    expected: "Должно попасть в модерацию, хештег НЕ обработается"
  }
];

// Функция создания тестового webhook payload
function createWebhookPayload(messageText, userId = 123456789, messageId = Date.now()) {
  return {
    update_id: messageId,
    message: {
      message_id: messageId,
      from: {
        id: userId,
        is_bot: false,
        first_name: "Test",
        last_name: "User",
        username: "testuser"
      },
      chat: {
        id: -1001234567890,
        title: "Test Chat",
        type: "supergroup"
      },
      date: Math.floor(Date.now() / 1000),
      text: messageText
    }
  };
}

// Функция создания callback payload
function createCallbackPayload(action, violationId, userId = 123456789) {
  return {
    update_id: Date.now(),
    callback_query: {
      id: `callback_${Date.now()}`,
      from: {
        id: 987654321,
        is_bot: false,
        first_name: "Admin",
        username: "admin"
      },
      message: {
        message_id: 12345,
        chat: {
          id: -1001111111111
        }
      },
      data: `${action}_${violationId}`
    }
  };
}

// Основная функция тестирования
async function runTests() {
  console.log('🚀 Запуск тестирования системы модерации\n');

  for (let i = 0; i < testMessages.length; i++) {
    const test = testMessages[i];
    console.log(`\n📝 Тест ${i + 1}: ${test.name}`);
    console.log(`Сообщение: "${test.message}"`);
    console.log(`Ожидается: ${test.expected}`);
    
    try {
      const payload = createWebhookPayload(test.message, 123456789 + i);
      
      const response = await axios.post(WEBHOOK_URL, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 10000
      });
      
      console.log(`✅ Статус: ${response.status}`);
      console.log(`📊 Результат:`, JSON.stringify(response.data, null, 2));
      
      // Если есть violation_id, можно протестировать кнопки
      if (response.data.violation_id) {
        console.log(`\n🔘 Тестируем кнопки для violation_id: ${response.data.violation_id}`);
        await testCallbackButtons(response.data.violation_id);
      }
      
    } catch (error) {
      console.log(`❌ Ошибка:`, error.response?.data || error.message);
    }
    
    console.log('─'.repeat(60));
  }
}

// Функция тестирования кнопок
async function testCallbackButtons(violationId) {
  const actions = ['approve', 'reject', 'mute', 'ban', 'whitelist'];
  
  // Тестируем только одну кнопку чтобы не испортить данные
  const testAction = 'approve';
  
  try {
    const callbackPayload = createCallbackPayload(testAction, violationId);
    
    const response = await axios.post(CALLBACK_URL, callbackPayload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 5000
    });
    
    console.log(`✅ Кнопка "${testAction}": ${response.status}`);
    console.log(`📊 Результат:`, JSON.stringify(response.data, null, 2));
    
  } catch (error) {
    console.log(`❌ Ошибка кнопки "${testAction}":`, error.response?.data || error.message);
  }
}

// Функция проверки состояния базы данных
async function checkDatabaseState() {
  console.log('\n📊 Проверка состояния базы данных:');
  
  const queries = [
    {
      name: "Последние проанализированные сообщения",
      sql: "SELECT telegram_id, message_text, is_spam, is_advertisement, severity_score FROM analyzed_messages ORDER BY analysis_timestamp DESC LIMIT 3"
    },
    {
      name: "Активные нарушения",
      sql: "SELECT id, telegram_id, violation_type, severity, admin_action FROM moderation_violations WHERE admin_action = 'pending' ORDER BY created_at DESC LIMIT 3"
    },
    {
      name: "Очередь модерации",
      sql: "SELECT id, telegram_id, status, processed_by FROM moderation_queue WHERE status = 'pending' ORDER BY created_at DESC LIMIT 3"
    }
  ];
  
  // Здесь нужно будет подключиться к базе данных
  console.log('💡 Для проверки базы выполните эти запросы в psql:');
  queries.forEach(query => {
    console.log(`\n-- ${query.name}`);
    console.log(query.sql + ';');
  });
}

// Запуск тестов
if (require.main === module) {
  runTests()
    .then(() => {
      console.log('\n🎉 Тестирование завершено!');
      checkDatabaseState();
    })
    .catch(error => {
      console.error('💥 Критическая ошибка:', error);
    });
}

module.exports = {
  runTests,
  testCallbackButtons,
  createWebhookPayload,
  createCallbackPayload
};