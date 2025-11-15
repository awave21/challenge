const { Pool } = require('pg');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'challengearsenbot',
  password: 'secure_postgres_password_2024',
  port: 5432,
});

async function cleanOldPrompts() {
  try {
    console.log('🧹 Удаляем старые промпты...');
    
    // Удаляем все промпты со старыми провайдерами
    const result = await pool.query(`
      DELETE FROM moderation_prompts 
      WHERE provider IN ('huggingface', 'openai', 'yandex')
      RETURNING *
    `);
    
    console.log(`✅ Удалено ${result.rowCount} старых промптов`);
    
    // Создаем новый универсальный промпт для ProxyAPI
    await pool.query(`
      INSERT INTO moderation_prompts (provider, prompt_type, content, is_active)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (provider, prompt_type) DO UPDATE SET
        content = EXCLUDED.content,
        is_active = EXCLUDED.is_active,
        updated_at = CURRENT_TIMESTAMP
    `, [
      'proxyapi',
      'system', 
      'You are a content moderation assistant. Analyze messages for harmful content including spam, toxicity, harassment, and inappropriate material. Return a JSON response with toxicity_score (0-1), spam_probability (0-1), and explanation.',
      true
    ]);
    
    console.log('✅ Создан новый универсальный промпт для ProxyAPI');
    
    // Проверяем результат
    const prompts = await pool.query('SELECT * FROM moderation_prompts ORDER BY created_at DESC');
    console.log('\n📋 Текущие промпты:');
    prompts.rows.forEach(prompt => {
      console.log(`- ${prompt.provider}/${prompt.prompt_type}: ${prompt.is_active ? 'Активен' : 'Неактивен'}`);
    });
    
  } catch (error) {
    console.error('❌ Ошибка:', error);
  } finally {
    await pool.end();
  }
}

cleanOldPrompts();