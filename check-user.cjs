const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'challengearsenbot',
  password: process.env.DB_PASSWORD || 'password',
  port: parseInt(process.env.DB_PORT) || 5432,
});

async function checkAndUnblockUser() {
  try {
    const telegramId = 987654321;
    
    console.log(`🔍 Проверяем пользователя с telegram_id: ${telegramId}`);
    
    // Проверяем пользователя
    const userResult = await pool.query(
      'SELECT id, telegram_id, username, first_name, points, is_blocked FROM users WHERE telegram_id = $1',
      [telegramId]
    );
    
    if (userResult.rows.length === 0) {
      console.log('❌ Пользователь не найден');
      return;
    }
    
    const user = userResult.rows[0];
    console.log('📊 Данные пользователя:');
    console.log(`  ID: ${user.id}`);
    console.log(`  Telegram ID: ${user.telegram_id}`);
    console.log(`  Username: ${user.username || 'не указан'}`);
    console.log(`  First Name: ${user.first_name || 'не указан'}`);
    console.log(`  Points: ${user.points}`);
    console.log(`  Is Blocked: ${user.is_blocked}`);
    
    if (user.is_blocked) {
      console.log('\n🔧 Разблокируем пользователя для тестирования...');
      await pool.query(
        'UPDATE users SET is_blocked = false WHERE telegram_id = $1',
        [telegramId]
      );
      console.log('✅ Пользователь разблокирован!');
    } else {
      console.log('✅ Пользователь не заблокирован');
    }
    
    // Проверяем submissions пользователя
    const submissionsResult = await pool.query(
      'SELECT COUNT(*) as count FROM submissions WHERE user_id = $1',
      [user.id]
    );
    console.log(`\n📊 Submissions пользователя: ${submissionsResult.rows[0].count}`);
    
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
  } finally {
    await pool.end();
  }
}

checkAndUnblockUser();