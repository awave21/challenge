#!/usr/bin/env node

require('dotenv').config();

const https = require('https');

const botToken = process.env.TELEGRAM_BOT_TOKEN;
const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

if (!botToken) {
  console.error('❌ TELEGRAM_BOT_TOKEN не найден в .env');
  process.exit(1);
}

const webhookUrl = 'https://challengearsenbot.integration-ai.ru/api/telegram/webhook';

const postData = JSON.stringify({
  url: webhookUrl,
  secret_token: webhookSecret
});

const options = {
  hostname: 'api.telegram.org',
  port: 443,
  path: `/bot${botToken}/setWebhook`,
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

console.log('🔄 Обновляем webhook URL на HTTPS...');
console.log(`📡 Новый URL: ${webhookUrl}`);

const req = https.request(options, (res) => {
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    try {
      const response = JSON.parse(data);
      if (response.ok) {
        console.log('✅ Webhook успешно обновлен!');
        console.log('📋 Описание:', response.description);
      } else {
        console.error('❌ Ошибка обновления webhook:', response.description);
        console.error('🔍 Код ошибки:', response.error_code);
      }
    } catch (error) {
      console.error('❌ Ошибка парсинга ответа:', error.message);
      console.error('📄 Сырой ответ:', data);
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Ошибка запроса:', error.message);
});

req.write(postData);
req.end();