require('dotenv').config();

async function getAvailableChats() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  
  if (!botToken) {
    console.log('❌ TELEGRAM_BOT_TOKEN не найден в .env');
    return;
  }
  
  console.log('🔍 Получаем список доступных чатов...');
  
  try {
    // Получаем обновления
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=100`);
    const data = await response.json();
    
    if (!data.ok) {
      console.log('❌ Ошибка получения обновлений:', data.description);
      return;
    }
    
    const chats = new Map();
    
    // Собираем уникальные чаты
    data.result.forEach(update => {
      if (update.message && update.message.chat) {
        const chat = update.message.chat;
        chats.set(chat.id, {
          id: chat.id,
          type: chat.type,
          title: chat.title || `${chat.first_name || ''} ${chat.last_name || ''}`.trim(),
          username: chat.username
        });
      }
    });
    
    if (chats.size === 0) {
      console.log('📭 Нет доступных чатов в обновлениях');
      console.log('💡 Отправьте сообщение боту в канале/группе, затем повторите');
      return;
    }
    
    console.log(`📋 Найдено ${chats.size} чатов:`);
    console.log('');
    
    chats.forEach((chat, id) => {
      console.log(`🔹 ID: ${id}`);
      console.log(`   Тип: ${chat.type}`);
      console.log(`   Название: ${chat.title || 'Без названия'}`);
      if (chat.username) {
        console.log(`   Username: @${chat.username}`);
      }
      console.log('');
    });
    
    // Тестируем каждый чат
    console.log('🧪 Тестируем отправку сообщений...');
    console.log('');
    
    for (const [chatId, chat] of chats) {
      console.log(`📤 Тестируем чат: ${chat.title} (${chatId})`);
      
      const testResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: '🧪 Тест системы модерации\n\nЭто тестовое сообщение для проверки доступности чата.'
        })
      });
      
      const testData = await testResponse.json();
      
      if (testData.ok) {
        console.log(`✅ Успешно! Можно использовать ID: ${chatId}`);
        console.log(`📋 Message ID: ${testData.result.message_id}`);
      } else {
        console.log(`❌ Ошибка: ${testData.description}`);
      }
      console.log('');
    }
    
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
  }
}

getAvailableChats();