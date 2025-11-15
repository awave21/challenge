const { Client } = require('pg');

async function fixSpamPatternFinal() {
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

    // Финальное исправление - покрываем все формы слова "купить"
    const updateResult = await client.query(`
      UPDATE spam_patterns 
      SET pattern_value = 'реклама|продам|куп(ите|лю|ил|ить|им)|скидка|акция|промокод',
          description = 'Рекламные ключевые слова (финальная версия)',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 2
    `);

    if (updateResult.rowCount > 0) {
      console.log('✅ Паттерн спама исправлен окончательно');
      
      // Проверяем результат
      const checkResult = await client.query('SELECT * FROM spam_patterns WHERE id = 2');
      console.log('📋 Финальный паттерн:', checkResult.rows[0]);
    }

    // Также обновим второй паттерн
    const updateResult2 = await client.query(`
      UPDATE spam_patterns 
      SET pattern_value = 'реклама|продам|куп(ите|лю|ил|ить|им)',
          description = 'Рекламные слова (финальная версия)',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 15
    `);

    if (updateResult2.rowCount > 0) {
      console.log('✅ Второй паттерн также исправлен окончательно');
    }

    // Финальное тестирование
    console.log('\n🧪 Финальное тестирование паттернов:');
    const testMessages = [
      'Купите наш товар!',
      'куплю iPhone',
      'купил машину',
      'купить дом',
      'купим квартиру',
      'продам машину',
      'реклама услуг',
      'обычное сообщение',
      'hello world'
    ];

    for (const message of testMessages) {
      const regex = new RegExp('реклама|продам|куп(ите|лю|ил|ить|им)|скидка|акция|промокод', 'gi');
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

fixSpamPatternFinal();