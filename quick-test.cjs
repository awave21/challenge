const axios = require('axios');

// Быстрый тест одного сообщения
async function quickTest(message = "Продам iPhone дешево!") {
  console.log(`🧪 Тестируем: "${message}"`);
  
  const payload = {
    update_id: Date.now(),
    message: {
      message_id: Date.now(),
      from: {
        id: 999888777,
        is_bot: false,
        first_name: "Тестер",
        username: "tester"
      },
      chat: {
        id: -1001234567890,
        type: "supergroup"
      },
      date: Math.floor(Date.now() / 1000),
      text: message
    }
  };

  try {
    const response = await axios.post('http://localhost:3001/api/telegram/webhook', payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });
    
    console.log('✅ Результат:', response.data);
    
    if (response.data.violation_id) {
      console.log(`🚨 Создано нарушение ID: ${response.data.violation_id}`);
      console.log('💡 Проверь админский чат на уведомление!');
    }
    
  } catch (error) {
    console.log('❌ Ошибка:', error.response?.data || error.message);
  }
}

// Запуск с аргументом или дефолтным сообщением
const testMessage = process.argv[2] || "Продам iPhone дешево!";
quickTest(testMessage);