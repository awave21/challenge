const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'challengearsenbot',
  password: process.env.DB_PASSWORD || 'password',
  port: parseInt(process.env.DB_PORT) || 5432,
});

async function checkDatabase() {
  try {
    console.log('🔍 Проверяем активные челленджи...');
    const challengesResult = await pool.query(
      'SELECT id, title, hashtag, points, is_active FROM challenges WHERE is_active = true ORDER BY id'
    );
    
    console.log(`\n📊 Найдено активных челленджей: ${challengesResult.rows.length}`);
    challengesResult.rows.forEach(challenge => {
      console.log(`  ID: ${challenge.id}, Hashtag: ${challenge.hashtag}, Points: ${challenge.points}, Title: ${challenge.title}`);
    });
    
    console.log('\n🔍 Проверяем пользователей...');
    const usersResult = await pool.query(
      'SELECT COUNT(*) as count FROM users'
    );
    console.log(`📊 Всего пользователей: ${usersResult.rows[0].count}`);
    
    console.log('\n🔍 Проверяем submissions...');
    const submissionsResult = await pool.query(
      'SELECT COUNT(*) as count FROM submissions'
    );
    console.log(`📊 Всего submissions: ${submissionsResult.rows[0].count}`);
    
    // Если нет активных челленджей, создадим тестовые
    if (challengesResult.rows.length === 0) {
      console.log('\n⚠️  Нет активных челленджей! Создаем тестовые...');
      
      await pool.query(`
        INSERT INTO challenges (title, description, hashtag, points, date, is_active)
        VALUES 
        ('Спорт и здоровье', 'Поделитесь своими спортивными достижениями', '#спорт', 10, CURRENT_DATE, true),
        ('Здоровый образ жизни', 'Расскажите о здоровых привычках', '#здоровье', 15, CURRENT_DATE, true),
        ('Фитнес челлендж', 'Покажите свои тренировки', '#фитнес', 20, CURRENT_DATE, true)
        ON CONFLICT (hashtag) DO NOTHING
      `);
      
      console.log('✅ Тестовые челленджи созданы!');
      
      // Проверяем еще раз
      const newChallengesResult = await pool.query(
        'SELECT id, title, hashtag, points, is_active FROM challenges WHERE is_active = true ORDER BY id'
      );
      
      console.log(`\n📊 Теперь активных челленджей: ${newChallengesResult.rows.length}`);
      newChallengesResult.rows.forEach(challenge => {
        console.log(`  ID: ${challenge.id}, Hashtag: ${challenge.hashtag}, Points: ${challenge.points}, Title: ${challenge.title}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Ошибка проверки базы данных:', error.message);
  } finally {
    await pool.end();
  }
}

checkDatabase();