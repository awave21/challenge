#!/usr/bin/env node

/**
 * Утилита для получения chat_id канала администратора
 * Использование:
 * 1. node get-admin-chat-id.cjs @channel_username
 * 2. node get-admin-chat-id.cjs (интерактивный режим)
 */

const { query } = require('./server/config/database');
require('dotenv').config();

async function getChatId(identifier) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  
  if (!botToken) {
    console.error('❌ TELEGRAM_BOT_TOKEN не настроен в .env файле');
    process.exit(1);
  }

  try {
    console.log(`🔍 Получаю информацию о канале: ${identifier}`);
    
    // Убираем @ если есть
    const cleanIdentifier = identifier.startsWith('@') ? identifier.slice(1) : identifier;
    
    // Пробуем получить информацию через username
    let chatId = `@${cleanIdentifier}`;
    
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=${chatId}`);
    const data = await response.json();
    
    if (!data.ok) {
      console.error(`❌ Ошибка получения информации о канале: ${data.description}`);
      console.log('\n💡 Возможные причины:');
      console.log('   • Бот не добавлен в канал как администратор');
      console.log('   • Неверное имя канала');
      console.log('   • Канал приватный');
      return null;
    }

    const chat = data.result;
    
    console.log('\n✅ Информация о канале получена:');
    console.log(`   📝 Название: ${chat.title}`);
    console.log(`   🆔 Chat ID: ${chat.id}`);
    console.log(`   👤 Username: ${chat.username ? '@' + chat.username : 'Не установлен'}`);
    console.log(`   📊 Тип: ${chat.type}`);
    
    return {
      id: chat.id,
      title: chat.title,
      username: chat.username,
      type: chat.type,
      description: chat.description
    };
    
  } catch (error) {
    console.error('❌ Ошибка при получении chat_id:', error.message);
    return null;
  }
}

async function saveAdminChatId(chatId) {
  try {
    // Обновляем настройку в базе данных
    await query(
      'UPDATE moderation_settings SET setting_value = $1, updated_at = CURRENT_TIMESTAMP WHERE setting_key = $2',
      [chatId.toString(), 'admin_telegram_id']
    );
    
    console.log(`\n💾 Chat ID сохранен в базе данных: ${chatId}`);
    console.log('✅ Теперь система модерации будет отправлять уведомления в этот канал');
    
  } catch (error) {
    console.error('❌ Ошибка сохранения в базу данных:', error.message);
  }
}

async function interactiveMode() {
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question('📝 Введите username канала (например, @my_admin_channel): ', (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  console.log('🤖 Утилита получения Chat ID для уведомлений администратора\n');
  
  let channelIdentifier = process.argv[2];
  
  if (!channelIdentifier) {
    channelIdentifier = await interactiveMode();
  }
  
  if (!channelIdentifier) {
    console.error('❌ Не указан канал');
    process.exit(1);
  }
  
  const chatInfo = await getChatId(channelIdentifier);
  
  if (chatInfo) {
    console.log('\n❓ Сохранить этот chat_id как канал для уведомлений администратора? (y/n)');
    
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    rl.question('Ответ: ', async (answer) => {
      if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
        await saveAdminChatId(chatInfo.id);
      } else {
        console.log('📋 Chat ID не сохранен. Вы можете использовать его вручную:');
        console.log(`   Chat ID: ${chatInfo.id}`);
      }
      
      rl.close();
      process.exit(0);
    });
  } else {
    process.exit(1);
  }
}

// Обработка ошибок
process.on('unhandledRejection', (error) => {
  console.error('❌ Необработанная ошибка:', error.message);
  process.exit(1);
});

main().catch(console.error);