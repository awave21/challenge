const https = require('https');

const TELEGRAM_BOT_TOKEN = '8589200819:AAHPpIDXWKa9aX7PuZx0uG8_8X40rySc27A';
const CHANNEL_LINK = 'https://t.me/+xmCGnM2nFJQ3ODMy';

// Функция для получения информации о чате
async function getChatInfo() {
    try {
        // Сначала попробуем получить updates чтобы найти chat_id
        const updatesUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates`;
        
        const req = https.get(updatesUrl, (res) => {
            let data = '';
            
            res.on('data', (chunk) => {
                data += chunk;
            });
            
            res.on('end', () => {
                try {
                    const response = JSON.parse(data);
                    console.log('=== Telegram Bot Updates ===');
                    console.log(JSON.stringify(response, null, 2));
                    
                    if (response.ok && response.result.length > 0) {
                        console.log('\n=== Найденные чаты ===');
                        response.result.forEach((update, index) => {
                            if (update.message) {
                                const chat = update.message.chat;
                                console.log(`Update ${index + 1}:`);
                                console.log(`  Chat ID: ${chat.id}`);
                                console.log(`  Chat Type: ${chat.type}`);
                                console.log(`  Chat Title: ${chat.title || 'N/A'}`);
                                console.log(`  From User: ${update.message.from.first_name} (${update.message.from.id})`);
                                console.log('---');
                            }
                        });
                    } else {
                        console.log('\nНет доступных updates. Попробуйте:');
                        console.log('1. Добавить бота в канал как администратора');
                        console.log('2. Отправить любое сообщение в канал');
                        console.log('3. Запустить скрипт снова');
                    }
                } catch (error) {
                    console.error('Ошибка парсинга ответа:', error);
                    console.log('Raw response:', data);
                }
            });
        });
        
        req.on('error', (error) => {
            console.error('Ошибка запроса:', error);
        });
        
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

console.log('Получение информации о Telegram канале...');
console.log('Канал:', CHANNEL_LINK);
console.log('Бот:', TELEGRAM_BOT_TOKEN.substring(0, 10) + '...');
console.log('');

getChatInfo();