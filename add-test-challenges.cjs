const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'challengearsenbot',
  password: process.env.DB_PASSWORD || 'password',
  port: parseInt(process.env.DB_PORT) || 5432,
});

async function addTestChallenges() {
  try {
    console.log('🔧 Добавляем челленджи для тестовых хештегов...');
    
    // Проверяем, существуют ли уже такие челленджи
    const existingChallenges = await pool.query(
      'SELECT hashtag FROM challenges WHERE hashtag IN ($1, $2)',
      ['#спорт', '#здоровье']
    );
    
    const existingHashtags = existingChallenges.rows.map(row => row.hashtag);
    
    if (!existingHashtags.includes('#спорт')) {
      await pool.query(`
        INSERT INTO challenges (title, description, hashtag, points, date, is_active)
        VALUES ('Спорт и здоровье', 'Поделитесь своими спортивными достижениями', '#спорт', 25, CURRENT_DATE, true)
      `);
    }
    
    if (!existingHashtags.includes('#здоровье')) {
      await pool.query(`
        INSERT INTO challenges (title, description, hashtag, points, date, is_active)
        VALUES ('Здоровый образ жизни', 'Расскажите о здоровых привычках', '#здоровье', 30, CURRENT_DATE, true)
      `);
    }
    
    console.log('✅ Челленджи для #спорт и #здоровье добавлены!');
    
    // Проверяем результат
    const result = await pool.query(
      'SELECT id, title, hashtag, points FROM challenges WHERE hashtag IN ($1, $2)',
      ['#спорт', '#здоровье']
    );
    
    console.log('\n📊 Добавленные челленджи:');
    result.rows.forEach(challenge => {
      console.log(`  ${challenge.hashtag}: ${challenge.points} баллов - "${challenge.title}"`);
    });
    
  } catch (error) {
    console.error('❌ Ошибка добавления челленджей:', error.message);
  } finally {
    await pool.end();
  }
}

addTestChallenges();