const { query, transaction } = require('./server/config/database');

async function debugUser() {
  try {
    console.log('🔍 Диагностика пользователя kris_do_it...\n');
    
    // 1. Проверяем пользователя
    const user = await query('SELECT * FROM users WHERE username = $1', ['kris_do_it']);
    console.log('👤 Пользователь:', user.rows[0]);
    
    // 2. Проверяем челлендж
    const challenge = await query('SELECT * FROM challenges WHERE hashtag = $1', ['#погнали']);
    console.log('🎯 Челлендж:', challenge.rows[0]);
    
    // 3. Проверяем заявки
    const submissions = await query('SELECT * FROM submissions WHERE user_id = $1', [user.rows[0]?.id]);
    console.log('📝 Заявки:', submissions.rows);
    
    // 4. Проверяем нарушения
    const violations = await query('SELECT * FROM moderation_violations WHERE telegram_id = $1', ['631031801']);
    console.log('⚠️ Нарушения:', violations.rows);
    
    // 5. Проверяем настройки модерации
    const settings = await query('SELECT * FROM moderation_settings WHERE setting_key IN ($1, $2)', 
      ['spam_detection_sensitivity', 'admin_telegram_id']);
    console.log('⚙️ Настройки модерации:', settings.rows);
    
    // 6. Симулируем обработку хештега
    console.log('\n🧪 Симуляция обработки хештега #погнали...');
    
    const result = await transaction(async (client) => {
      // Проверяем активный челлендж
      const challengeResult = await client.query(
        'SELECT id, points FROM challenges WHERE hashtag = $1 AND is_active = true',
        ['#погнали']
      );
      
      if (challengeResult.rows.length === 0) {
        return { error: 'Нет активного челленджа для #погнали' };
      }
      
      const challenge = challengeResult.rows[0];
      console.log('✅ Найден активный челлендж:', challenge);
      
      // Проверяем существующие заявки
      const existingSubmission = await client.query(
        'SELECT id FROM submissions WHERE user_id = $1 AND challenge_id = $2',
        [user.rows[0].id, challenge.id]
      );
      
      if (existingSubmission.rows.length > 0) {
        return { error: 'Заявка уже существует', submission_id: existingSubmission.rows[0].id };
      }
      
      console.log('✅ Заявки нет, можно создать новую');
      
      // Создаем заявку (в тестовом режиме не создаем)
      console.log(`📝 Можно создать заявку: user_id=${user.rows[0].id}, challenge_id=${challenge.id}, points=${challenge.points}`);
      
      return { 
        success: true, 
        user_id: user.rows[0].id, 
        challenge_id: challenge.id, 
        points: challenge.points 
      };
    });
    
    console.log('🎯 Результат симуляции:', result);
    
    // 7. Проверяем webhook статус
    console.log('\n🌐 Проверка webhook...');
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (botToken) {
      try {
        const response = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
        const webhookInfo = await response.json();
        console.log('📡 Webhook info:', webhookInfo.result);
      } catch (error) {
        console.log('❌ Ошибка проверки webhook:', error.message);
      }
    } else {
      console.log('❌ TELEGRAM_BOT_TOKEN не настроен');
    }
    
  } catch (error) {
    console.error('❌ Ошибка диагностики:', error);
  } finally {
    process.exit(0);
  }
}

debugUser();