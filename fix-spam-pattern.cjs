const { Client } = require('pg');

async function fixSpamPattern() {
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

    // Обновляем паттерн с ID 2 для более гибкого поиска
    const updateResult = await client.query(`
      UPDATE spam_patterns 
      SET pattern_value = 'реклама|продам|купи(те|ю)|скидка|акция|промокод',
          description = 'Рекламные ключевые слова (обновлено)',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 2
    `);

    if (updateResult.rowCount > 0) {
      console.log('✅ Паттерн спама обновлен успешно');
      
      // Проверяем результат
      const checkResult = await client.query('SELECT * FROM spam_patterns WHERE id = 2');
      console.log('📋 Обновленный паттерн:', checkResult.rows[0]);
    } else {
      console.log('⚠️ Паттерн с ID 2 не найден');
    }

    // Также обновим паттерн с ID 15 для консистентности
    const updateResult2 = await client.query(`
      UPDATE spam_patterns 
      SET pattern_value = 'реклама|продам|купи(те|ю)',
          description = 'Рекламные слова (обновлено)',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 15
    `);

    if (updateResult2.rowCount > 0) {
      console.log('✅ Второй паттерн спама также обновлен');
    }

    // Тестируем новый паттерн
    console.log('\n🧪 Тестирование паттернов:');
    const testMessages = [
      'Купите наш товар!',
      'куплю iPhone',
      'продам машину',
      'реклама услуг'
    ];

    for (const message of testMessages) {
      const regex1 = new RegExp('реклама|продам|купи(те|ю)|скидка|акция|промокод', 'gi');
      const matches = regex1.test(message);
      console.log(`"${message}" -> ${matches ? '✅ НАЙДЕНО' : '❌ НЕ НАЙДЕНО'}`);
    }

  } catch (error) {
    console.error('❌ Ошибка:', error);
  } finally {
    await client.end();
    console.log('🔌 Соединение закрыто');
  }
}

fixSpamPattern();