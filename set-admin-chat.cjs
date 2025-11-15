const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'challengearsenbot',
  password: process.env.DB_PASSWORD || 'secure_postgres_password_2024',
  port: process.env.DB_PORT || 5432,
});

async function setAdminChat() {
  const chatId = process.argv[2] || '-3442209172';
  
  try {
    console.log('🔧 Настройка admin chat_id...');
    console.log('📋 Устанавливаем chat_id:', chatId);
    
    // Проверяем существование таблицы
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'admin_settings'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ Таблица admin_settings не существует. Примените миграцию сначала.');
      process.exit(1);
    }
    
    // Устанавливаем admin_chat_id
    await pool.query(`
      INSERT INTO admin_settings (key, value, updated_at)
      VALUES ('admin_chat_id', $1, NOW())
      ON CONFLICT (key) 
      DO UPDATE SET value = $1, updated_at = NOW()
    `, [chatId]);
    
    console.log('✅ Admin chat_id успешно установлен:', chatId);
    
    // Проверяем установку
    const result = await pool.query(`
      SELECT value FROM admin_settings WHERE key = 'admin_chat_id'
    `);
    
    if (result.rows.length > 0) {
      console.log('🔍 Проверка: admin_chat_id =', result.rows[0].value);
    }
    
  } catch (error) {
    console.error('❌ Ошибка при установке admin_chat_id:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

setAdminChat();