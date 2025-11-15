require('dotenv').config();

async function getCorrectChatId() {
    const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!TELEGRAM_BOT_TOKEN) {
        console.log('❌ TELEGRAM_BOT_TOKEN не найден в .env');
        return;
    }
    
    console.log('🔍 Инструкция по получению правильного chat_id:');
    console.log('');
    console.log('1. Добавьте бота в ваш канал как администратора');
    console.log('2. Дайте боту права на отправку сообщений');
    console.log('3. Отправьте любое сообщение в канал');
    console.log('4. Запустите эту команду снова');
    console.log('');
    
    try {
        // Временно удаляем webhook для получения обновлений
        console.log('🔧 Временно отключаем webhook...');
        const deleteResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteWebhook`);
        const deleteData = await deleteResponse.json();
        
        if (deleteData.ok) {
            console.log('✅ Webhook отключен');
            
            // Получаем последние обновления
            console.log('📥 Получаем последние сообщения...');
            const updatesResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?limit=10`);
            const updatesData = await updatesResponse.json();
            
            if (updatesData.ok && updatesData.result.length > 0) {
                console.log('📋 Найденные чаты:');
                const chats = new Set();
                
                updatesData.result.forEach(update => {
                    if (update.message && update.message.chat) {
                        const chat = update.message.chat;
                        const chatInfo = `ID: ${chat.id}, Тип: ${chat.type}, Название: ${chat.title || chat.first_name || 'Без названия'}`;
                        chats.add(chatInfo);
                    }
                });
                
                chats.forEach(chat => console.log(`  📍 ${chat}`));
                
                if (chats.size === 0) {
                    console.log('  ❌ Чаты не найдены. Отправьте сообщение в канал и попробуйте снова.');
                }
            } else {
                console.log('❌ Обновления не найдены. Отправьте сообщение в канал и попробуйте снова.');
            }
            
            // Восстанавливаем webhook
            console.log('🔧 Восстанавливаем webhook...');
            const webhookUrl = process.env.WEBHOOK_URL || 'https://challengearsenbot.integration-ai.ru/webhook/telegram';
            const setWebhookResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook?url=${webhookUrl}`);
            const webhookData = await setWebhookResponse.json();
            
            if (webhookData.ok) {
                console.log('✅ Webhook восстановлен');
            } else {
                console.log('❌ Ошибка восстановления webhook:', webhookData.description);
            }
            
        } else {
            console.log('❌ Ошибка отключения webhook:', deleteData.description);
        }
        
    } catch (error) {
        console.log('❌ Ошибка:', error.message);
    }
}

getCorrectChatId();