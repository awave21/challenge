#!/usr/bin/env node

/**
 * Безопасная система миграций для ChallengeArsenBot
 * КРИТИЧЕСКИ ВАЖНО: Предотвращает потерю данных при деплое
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Подключение к базе данных
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'challengearsenbot',
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

/**
 * Создает таблицу для отслеживания миграций
 */
async function createMigrationsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) UNIQUE NOT NULL,
      applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      checksum VARCHAR(64) NOT NULL
    );
  `);
}

/**
 * Вычисляет контрольную сумму файла миграции
 */
function calculateChecksum(content) {
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Получает список примененных миграций
 */
async function getAppliedMigrations() {
  const result = await pool.query('SELECT filename FROM schema_migrations ORDER BY applied_at');
  return result.rows.map(row => row.filename);
}

/**
 * Применяет миграцию
 */
async function applyMigration(filename, content) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Выполняем миграцию
    await client.query(content);
    
    // Записываем в таблицу миграций
    const checksum = calculateChecksum(content);
    await client.query(
      'INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)',
      [filename, checksum]
    );
    
    await client.query('COMMIT');
    console.log(`✅ Миграция ${filename} применена успешно`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Основная функция миграции
 */
async function migrate() {
  try {
    console.log('🚀 Запуск системы миграций...');
    
    // Создаем таблицу миграций
    await createMigrationsTable();
    
    // Получаем список примененных миграций
    const appliedMigrations = await getAppliedMigrations();
    console.log(`📋 Применено миграций: ${appliedMigrations.length}`);
    
    // Ищем файлы миграций
    const migrationFiles = fs.readdirSync('.')
      .filter(file => file.startsWith('schema-') && file.endsWith('-migration.sql'))
      .sort();
    
    console.log(`📁 Найдено файлов миграций: ${migrationFiles.length}`);
    
    // Применяем новые миграции
    let appliedCount = 0;
    for (const filename of migrationFiles) {
      if (!appliedMigrations.includes(filename)) {
        console.log(`🔄 Применяем миграцию: ${filename}`);
        const content = fs.readFileSync(filename, 'utf8');
        await applyMigration(filename, content);
        appliedCount++;
      } else {
        console.log(`⏭️  Пропускаем уже примененную миграцию: ${filename}`);
      }
    }
    
    if (appliedCount === 0) {
      console.log('✅ Все миграции уже применены');
    } else {
      console.log(`✅ Применено новых миграций: ${appliedCount}`);
    }
    
  } catch (error) {
    console.error('❌ Ошибка при выполнении миграций:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Запускаем миграции
if (require.main === module) {
  migrate();
}

module.exports = { migrate };