const { Client } = require('pg');

async function fixProviderConstraint() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    database: 'challengearsenbot',
    user: 'postgres',
    password: 'secure_postgres_password_2024'
  });

  try {
    await client.connect();
    console.log('🔗 Подключен к базе данных');

    // Сначала удаляем все старые записи с неподдерживаемыми провайдерами
    console.log('🗑️ Удаляем старые записи с устаревшими провайдерами...');
    const oldTokens = await client.query(`SELECT id, provider FROM moderation_api_tokens WHERE provider != 'proxyapi'`);
    console.log(`Найдено ${oldTokens.rows.length} записей для удаления:`, oldTokens.rows);
    
    await client.query(`DELETE FROM moderation_api_tokens WHERE provider != 'proxyapi'`);
    console.log('✅ Старые записи удалены');

    // Удаляем старый constraint
    console.log('🗑️ Удаляем старый constraint...');
    await client.query('ALTER TABLE moderation_api_tokens DROP CONSTRAINT IF EXISTS moderation_api_tokens_provider_check');

    // Добавляем новый constraint только для proxyapi
    console.log('✅ Добавляем новый constraint для proxyapi...');
    await client.query(`ALTER TABLE moderation_api_tokens ADD CONSTRAINT moderation_api_tokens_provider_check CHECK (provider = 'proxyapi')`);

    // Также обновим constraint для moderation_prompts если он существует
    console.log('🔄 Обновляем constraint для prompts...');
    
    // Сначала удаляем старые промпты с неподдерживаемыми провайдерами
    const oldPrompts = await client.query(`SELECT id, provider FROM moderation_prompts WHERE provider != 'proxyapi'`);
    console.log(`Найдено ${oldPrompts.rows.length} промптов для удаления:`, oldPrompts.rows);
    
    await client.query(`DELETE FROM moderation_prompts WHERE provider != 'proxyapi'`);
    console.log('✅ Старые промпты удалены');
    
    await client.query('ALTER TABLE moderation_prompts DROP CONSTRAINT IF EXISTS moderation_prompts_provider_check');
    await client.query(`ALTER TABLE moderation_prompts ADD CONSTRAINT moderation_prompts_provider_check CHECK (provider = 'proxyapi')`);

    // Проверяем результат
    console.log('🔍 Проверяем новые constraints...');
    const result = await client.query(`
      SELECT conname, pg_get_constraintdef(oid) as definition 
      FROM pg_constraint 
      WHERE conname LIKE '%provider_check%'
    `);
    
    console.log('📋 Текущие constraints:');
    result.rows.forEach(row => {
      console.log(`  ${row.conname}: ${row.definition}`);
    });

    console.log('✅ Миграция constraint завершена успешно!');

  } catch (error) {
    console.error('❌ Ошибка миграции:', error.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

fixProviderConstraint();