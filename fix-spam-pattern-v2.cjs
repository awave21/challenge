const { Client } = require('pg');

async function fixSpamPatternV2() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    database: 'challengearsenbot',
    user: 'postgres',
    password: 'secure_postgres_password_2024'
  });

  try {
    await client.connect();
    console.log('🔗 Подключение к базе данных установлено');

    // Исправляем паттерн - используем более гибкий подход
    const updateResult = await client.query(`
      UPDATE spam_patterns 
      SET pattern_value = 'реклама|продам|купи[тл][еюь]?|скидка|акция|промокод',
          description = 'Рекламные ключевые слова (исправлено v2)',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 2
    `);

    if (updateResult.rowCount > 0) {
      console.log('✅ Паттерн спама исправлен (v2)');
      
      // Проверяем результат
      const checkResult = await client.query('SELECT * FROM spam_patterns WHERE id = 2');
      console.log('📋 Исправленный паттерн:', checkResult.rows[0]);
    }

    // Также обновим второй паттерн
    const updateResult2 = await client.query(`
      UPDATE spam_patterns 
      SET pattern_value = 'реклама|продам|купи[тл][еюь]?',
          description = 'Рекламные слова (исправлено v2)',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 15
    `);

    if (updateResult2.rowCount > 0) {
      console.log('✅ Второй паттерн также исправлен');
    }

    // Тестируем исправленный паттерн
    console.log('\n🧪 Тестирование исправленных паттернов:');
    const testMessages = [
      'Купите наш товар!',
      'куплю iPhone',
      'купил машину',
      'купить дом',
      'продам машину',
      'реклама услуг',
      'обычное сообщение'
    ];

    for (const message of testMessages) {
      const regex = new RegExp('реклама|продам|купи[тл][еюь]?|скидка|акция|промокод', 'gi');
      const matches = regex.test(message);
      console.log(`"${message}" -> ${matches ? '✅ НАЙДЕНО' : '❌ НЕ НАЙДЕНО'}`);
    }

  } catch (error) {
    console.error('❌ Ошибка:', error);
  } finally {
    await client.end();
    console.log('🔌 Соединение закрыто');
  }
}

fixSpamPatternV2();