const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function checkSpamPatterns() {
  const client = await pool.connect();
  
  try {
    console.log('🔍 Checking spam_patterns table structure...\n');
    
    const columnsResult = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = 'spam_patterns'
      ORDER BY ordinal_position
    `);
    
    console.log('📋 spam_patterns columns:');
    columnsResult.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type}${col.is_nullable === 'NO' ? ' NOT NULL' : ''}`);
    });
    
    // Проверяем содержимое таблицы
    const dataResult = await client.query('SELECT * FROM spam_patterns LIMIT 5');
    console.log(`\n📊 Current data (${dataResult.rows.length} rows):`);
    dataResult.rows.forEach(row => {
      console.log(`  - ${row.pattern_type}: "${row.pattern_value}" (severity: ${row.severity})`);
    });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    client.release();
    await pool.end();
  }
}

checkSpamPatterns();