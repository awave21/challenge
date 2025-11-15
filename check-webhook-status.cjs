const fetch = require('node-fetch');
require('dotenv').config();

async function checkWebhookStatus() {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!botToken) {
      console.log('❌ TELEGRAM_BOT_TOKEN не настроен');
      return;
    }
    
    console.log('🌐 Проверяем статус webhook...\n');
    
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
    const data = await response.json();
    
    if (!data.ok) {
      console.log('❌ Ошибка получения информации о webhook:', data.description);
      return;
    }
    
    const info = data.result;
    
    console.log('📡 Webhook информация:');
    console.log(`   URL: ${info.url}`);
    console.log(`   Активен: ${info.url ? '✅' : '❌'}`);
    console.log(`   Необработанных обновлений: ${info.pending_update_count}`);
    console.log(`   Максимум соединений: ${info.max_connections}`);
    console.log(`   IP адрес: ${info.ip_address}`);
    
    if (info.last_error_date) {
      const errorDate = new Date(info.last_error_date * 1000);
      console.log(`   ⚠️ Последняя ошибка: ${errorDate.toLocaleString('ru-RU')}`);
      console.log(`   Сообщение ошибки: ${info.last_error_message}`);
    } else {
      console.log('   ✅ Ошибок нет');
    }
    
    if (info.pending_update_count > 0) {
      console.log(`\n⚠️ Внимание: ${info.pending_update_count} необработанных обновлений в очереди`);
      console.log('   Они будут обработаны автоматически после исправления ошибок');
    } else {
      console.log('\n✅ Очередь обновлений пуста');
    }
    
  } catch (error) {
    console.error('❌ Ошибка проверки webhook:', error);
  }
}

checkWebhookStatus();