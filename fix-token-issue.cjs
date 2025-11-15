const { Client } = require('pg');

async function fixTokenIssue() {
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

    // Удаляем неправильную запись
    const deleteResult = await client.query(
      "DELETE FROM moderation_api_tokens WHERE provider = 'huggingface' AND token = 'huggingface system Активен'"
    );
    
    console.log(`✅ Удалено ${deleteResult.rowCount} неправильных записей`);

    // Проверяем, что записи больше нет
    const checkResult = await client.query(
      "SELECT * FROM moderation_api_tokens WHERE provider = 'huggingface'"
    );
    
    console.log(`📊 Осталось записей для huggingface: ${checkResult.rowCount}`);
    
    if (checkResult.rowCount > 0) {
      console.log('Оставшиеся записи:', checkResult.rows);
    }

  } catch (error) {
    console.error('❌ Ошибка:', error);
  } finally {
    await client.end();
    console.log('🔌 Соединение закрыто');
  }
}

fixTokenIssue();