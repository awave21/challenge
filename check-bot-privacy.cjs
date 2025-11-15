#!/usr/bin/env node

require('dotenv').config();

async function checkBotPrivacy() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  
  if (!botToken) {
    console.error('❌ TELEGRAM_BOT_TOKEN не найден в .env');
    process.exit(1);
  }

  try {
    console.log('🔍 Проверка настроек приватности бота...\n');

    // Получаем информацию о боте
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
    const data = await response.json();

    if (!data.ok) {
      console.error('❌ Ошибка получения информации о боте:', data.description);
      return;
    }

    const bot = data.result;
    
    console.log('🤖 Информация о боте:');
    console.log(`   ID: ${bot.id}`);
    console.log(`   Имя: ${bot.first_name}`);
    console.log(`   Username: @${bot.username}`);
    console.log(`   Может присоединяться к группам: ${bot.can_join_groups ? '✅' : '❌'}`);
    console.log(`   Читает все сообщения: ${bot.can_read_all_group_messages ? '✅' : '❌'}`);
    console.log(`   Поддерживает inline запросы: ${bot.supports_inline_queries ? '✅' : '❌'}`);

    if (!bot.can_read_all_group_messages) {
      console.log('\n🚨 ПРОБЛЕМА НАЙДЕНА!');
      console.log('Бот НЕ может читать все сообщения в группах.');
      console.log('\n📋 Инструкция по исправлению:');
      console.log('1. Открой @BotFather в Telegram');
      console.log('2. Отправь команду /setprivacy');
      console.log('3. Выбери своего бота @' + bot.username);
      console.log('4. Выбери "Disable" - это ОТКЛЮЧИТ приватность');
      console.log('5. Теперь бот сможет читать ВСЕ сообщения в группах');
      console.log('\n⚠️  ВАЖНО: После изменения настроек нужно:');
      console.log('- Удалить бота из всех групп');
      console.log('- Добавить его обратно как администратора');
      console.log('- Дать права на удаление сообщений и блокировку');
    } else {
      console.log('\n✅ Настройки приватности корректны!');
      console.log('Бот может читать все сообщения в группах.');
    }

    // Проверяем webhook
    console.log('\n📡 Проверка webhook...');
    const webhookResponse = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
    const webhookData = await webhookResponse.json();

    if (webhookData.ok) {
      const webhook = webhookData.result;
      console.log(`   URL: ${webhook.url || 'Не установлен'}`);
      console.log(`   Ожидающие обновления: ${webhook.pending_update_count}`);
      console.log(`   Последняя ошибка: ${webhook.last_error_message || 'Нет'}`);
      
      if (webhook.pending_update_count > 0) {
        console.log('\n⚠️  Есть необработанные обновления. Возможно, webhook не работает корректно.');
      }
    }

  } catch (error) {
    console.error('❌ Ошибка:', error.message);
  }
}

checkBotPrivacy();