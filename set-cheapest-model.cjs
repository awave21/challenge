#!/usr/bin/env node

/**
 * Устанавливает самую дешевую модель для модерации
 */

const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'challengearsenbot',
  password: process.env.DB_PASSWORD || 'secure_postgres_password_2024',
  port: process.env.DB_PORT || 5432,
});

async function setCheapestModel() {
  console.log('💰 Установка самой дешевой модели для модерации...\n');

  try {
    // Самая дешевая модель - бесплатная Llama 3.1
    const cheapestModel = 'meta-llama/llama-3.1-8b-instruct:free';
    
    // Обновляем настройки
    await pool.query(`
      INSERT INTO moderation_settings (setting_key, setting_value, updated_at)
      VALUES ('ai_moderation_model', $1, NOW())
      ON CONFLICT (setting_key) 
      DO UPDATE SET setting_value = $1, updated_at = NOW()
    `, [cheapestModel]);
    
    // Включаем AI модерацию если она отключена
    await pool.query(`
      INSERT INTO moderation_settings (setting_key, setting_value, updated_at)
      VALUES ('ai_moderation_enabled', 'true', NOW())
      ON CONFLICT (setting_key) 
      DO UPDATE SET setting_value = 'true', updated_at = NOW()
    `);
    
    console.log('✅ Установлена самая дешевая модель:');
    console.log(`   Модель: ${cheapestModel}`);
    console.log('   Стоимость: $0 (БЕСПЛАТНО!)');
    console.log('   AI модерация: включена\n');
    
    // Показываем все доступные модели с ценами
    console.log('📊 Все доступные модели по цене:');
    console.log('   1. meta-llama/llama-3.1-8b-instruct:free - $0 (БЕСПЛАТНО)');
    console.log('   2. openai/gpt-4o-mini - $0.00015 за 1K токенов');
    console.log('   3. anthropic/claude-3-5-haiku-latest - $0.00025 за 1K токенов');
    console.log('   4. google/gemini-flash-1.5 - $0.00075 за 1K токенов');
    console.log('   5. anthropic/claude-3-5-sonnet-latest - $0.003 за 1K токенов');
    console.log('   6. openai/gpt-4o - $0.005 за 1K токенов\n');
    
    console.log('💡 Рекомендации:');
    console.log('   • Llama 3.1 (текущая) - бесплатная, хорошо работает с русским');
    console.log('   • GPT-4o-mini - очень дешевая, высокая точность');
    console.log('   • Claude Haiku - быстрая и точная для модерации\n');
    
    // Проверяем настройки ProxyAPI токена
    const tokenResult = await pool.query(`
      SELECT setting_value FROM moderation_settings 
      WHERE setting_key = 'proxyapi_token'
    `);
    
    if (tokenResult.rows.length === 0 || !tokenResult.rows[0].setting_value) {
      console.log('⚠️  ВНИМАНИЕ: ProxyAPI токен не настроен!');
      console.log('   Зайдите в админ панель → Модерация → Настройки');
      console.log('   и добавьте токен от ProxyAPI.ru');
    } else {
      console.log('✅ ProxyAPI токен настроен');
    }
    
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
  } finally {
    await pool.end();
  }
}

setCheapestModel().catch(console.error);