const { Client } = require('pg');

async function testTokenSave() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    database: 'challengearsenbot',
    user: 'postgres',
    password: 'secure_postgres_password_2024'
  });

  try {
    await client.connect();
    console.log('🔌 Подключен к базе данных');

    // Проверяем текущее состояние
    const beforeResult = await client.query(
      "SELECT * FROM moderation_api_tokens WHERE provider = 'huggingface'"
    );
    console.log(`📊 Записей для huggingface до теста: ${beforeResult.rowCount}`);

    // Имитируем сохранение токена через SQL (как это делает API)
    const testToken = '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';
    const testDescription = 'Hugging Face API токен';
    
    await client.query(`
      INSERT INTO moderation_api_tokens (provider, token, description, is_active)
      VALUES ($1, $2, $3, true)
    `, ['huggingface', testToken, testDescription]);

    console.log('✅ Тестовый токен сохранен');

    // Проверяем, что сохранилось
    const afterResult = await client.query(
      "SELECT id, provider, token, description FROM moderation_api_tokens WHERE provider = 'huggingface'"
    );
    
    console.log(`📊 Записей для huggingface после теста: ${afterResult.rowCount}`);
    
    if (afterResult.rowCount > 0) {
      const savedToken = afterResult.rows[0];
      console.log('💾 Сохраненные данные:');
      console.log(`  ID: ${savedToken.id}`);
      console.log(`  Provider: ${savedToken.provider}`);
      console.log(`  Token: ${savedToken.token}`);
      console.log(`  Description: ${savedToken.description}`);
      
      // Проверяем, правильно ли сохранился токен
      if (savedToken.token === testToken) {
        console.log('✅ Токен сохранился правильно!');
      } else {
        console.log('❌ Токен сохранился неправильно!');
        console.log(`  Ожидали: ${testToken}`);
        console.log(`  Получили: ${savedToken.token}`);
      }
    }

  } catch (error) {
    console.error('❌ Ошибка:', error);
  } finally {
    await client.end();
    console.log('🔌 Соединение закрыто');
  }
}

testTokenSave();