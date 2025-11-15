const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function checkTables() {
  const client = await pool.connect();
  
  try {
    console.log('🔍 Checking table structures...\n');
    
    // Получаем все таблицы модерации
    const tablesResult = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name LIKE 'moderation_%'
      ORDER BY table_name
    `);
    
    for (const table of tablesResult.rows) {
      console.log(`📋 Table: ${table.table_name}`);
      
      const columnsResult = await client.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_name = $1 
        ORDER BY ordinal_position
      `, [table.table_name]);
      
      columnsResult.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type}${col.is_nullable === 'NO' ? ' NOT NULL' : ''}`);
      });
      console.log('');
    }
    
    // Проверяем есть ли таблица spam_patterns
    const spamPatternsResult = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'spam_patterns'
    `);
    
    if (spamPatternsResult.rows.length === 0) {
      console.log('❌ Table spam_patterns does not exist!');
    } else {
      console.log('✅ Table spam_patterns exists');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    client.release();
    await pool.end();
  }
}

checkTables();