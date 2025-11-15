const { Client } = require('pg');
require('dotenv').config();

async function setAdminNotifications() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'challengearsenbot',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD
  });

  try {
    await client.connect();
    console.log('✅ Connected to database');

    // Устанавливаем chat_id канала как админский чат
    const chatId = '-1002835564553'; // ID твоего канала
    
    await client.query(`
      UPDATE moderation_settings 
      SET setting_value = $1 
      WHERE setting_key = 'admin_chat_id'
    `, [chatId]);

    console.log(`✅ Admin chat ID set to: ${chatId}`);

    // Проверяем настройки
    const result = await client.query(`
      SELECT setting_key, setting_value 
      FROM moderation_settings 
      WHERE setting_key IN ('admin_chat_id', 'admin_notification_enabled')
      ORDER BY setting_key
    `);

    console.log('\n📋 Current admin settings:');
    result.rows.forEach(row => {
      console.log(`  ${row.setting_key}: ${row.setting_value}`);
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.end();
  }
}

setAdminNotifications();