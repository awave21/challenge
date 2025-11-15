#!/usr/bin/env node

/**
 * Скрипт для проверки настроек Telegram бота
 * Проверяет доступность бота и его конфигурацию для Web App
 */

const https = require('https');
require('dotenv').config();

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const DOMAIN = 'https://challengearsenbot.integration-ai.ru';

if (!TELEGRAM_BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN не найден в .env файле');
  process.exit(1);
}

console.log('🔍 Проверка настроек Telegram бота...\n');

// Проверка информации о боте
function checkBotInfo() {
  return new Promise((resolve, reject) => {
    const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getMe`;
    
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.ok) {
            console.log('✅ Бот доступен:');
            console.log(`   ID: ${response.result.id}`);
            console.log(`   Имя: ${response.result.first_name}`);
            console.log(`   Username: @${response.result.username}`);
            console.log(`   Поддерживает группы: ${response.result.can_join_groups}`);
            console.log(`   Читает все сообщения: ${response.result.can_read_all_group_messages}`);
            resolve(response.result);
          } else {
            reject(new Error(`Ошибка API: ${response.description}`));
          }
        } catch (error) {
          reject(error);
        }
      });
    }).on('error', reject);
  });
}

// Проверка webhook
function checkWebhook() {
  return new Promise((resolve, reject) => {
    const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo`;
    
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.ok) {
            const webhook = response.result;
            console.log('\n📡 Webhook информация:');
            console.log(`   URL: ${webhook.url || 'Не установлен'}`);
            console.log(`   Ожидающие обновления: ${webhook.pending_update_count}`);
            if (webhook.last_error_date) {
              console.log(`   ⚠️ Последняя ошибка: ${webhook.last_error_message}`);
            }
            resolve(webhook);
          } else {
            reject(new Error(`Ошибка API: ${response.description}`));
          }
        } catch (error) {
          reject(error);
        }
      });
    }).on('error', reject);
  });
}

async function main() {
  try {
    await checkBotInfo();
    await checkWebhook();
    
    console.log('\n🔧 Инструкции по настройке Web App:');
    console.log('1. Откройте @BotFather в Telegram');
    console.log('2. Выберите команду /newapp');
    console.log('3. Выберите вашего бота @ChallengeArsenBot');
    console.log('4. Введите название: "ChallengeArsenBot"');
    console.log('5. Введите описание: "Система управления челленджами"');
    console.log('6. Загрузите иконку (512x512 PNG)');
    console.log(`7. Введите URL: ${DOMAIN}`);
    console.log('8. Выберите /setmenubutton');
    console.log('9. Выберите вашего бота');
    console.log('10. Введите текст кнопки: "Открыть приложение"');
    console.log(`11. Введите URL: ${DOMAIN}`);
    
    console.log('\n✅ После настройки Web App в BotFather проблема с пустыми initData должна исчезнуть');
    
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

main();