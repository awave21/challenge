const { query, transaction } = require('./server/config/database');

async function fixKrisPoints() {
  try {
    console.log('🔧 Исправляем баллы для пользователя kris_do_it...\n');
    
    const result = await transaction(async (client) => {
      // Получаем пользователя
      const userResult = await client.query(
        'SELECT id, username, points FROM users WHERE username = $1',
        ['kris_do_it']
      );
      
      if (userResult.rows.length === 0) {
        throw new Error('Пользователь kris_do_it не найден');
      }
      
      const user = userResult.rows[0];
      console.log('👤 Найден пользователь:', user);
      
      // Получаем челлендж
      const challengeResult = await client.query(
        'SELECT id, title, hashtag, points FROM challenges WHERE hashtag = $1 AND is_active = true',
        ['#погнали']
      );
      
      if (challengeResult.rows.length === 0) {
        throw new Error('Активный челлендж с #погнали не найден');
      }
      
      const challenge = challengeResult.rows[0];
      console.log('🎯 Найден челлендж:', challenge);
      
      // Проверяем, нет ли уже заявки
      const existingSubmission = await client.query(
        'SELECT id FROM submissions WHERE user_id = $1 AND challenge_id = $2',
        [user.id, challenge.id]
      );
      
      if (existingSubmission.rows.length > 0) {
        console.log('⚠️ Заявка уже существует:', existingSubmission.rows[0]);
        return { error: 'Заявка уже существует' };
      }
      
      // Создаем заявку
      const submissionResult = await client.query(
        `INSERT INTO submissions (user_id, challenge_id, message_text, hashtags, points_awarded, submitted_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         RETURNING id, points_awarded`,
        [
          user.id, 
          challenge.id, 
          'Восстановленная заявка после исправления webhook (сообщение с #погнали)', 
          '#погнали', 
          challenge.points
        ]
      );
      
      const submission = submissionResult.rows[0];
      console.log('📝 Создана заявка:', submission);
      
      // Начисляем баллы пользователю
      const updatedUserResult = await client.query(
        'UPDATE users SET points = points + $1, last_activity = CURRENT_TIMESTAMP WHERE id = $2 RETURNING points',
        [challenge.points, user.id]
      );
      
      const newPoints = updatedUserResult.rows[0].points;
      console.log(`💰 Начислено ${challenge.points} баллов. Новый баланс: ${newPoints}`);
      
      return {
        success: true,
        user_id: user.id,
        username: user.username,
        submission_id: submission.id,
        points_awarded: challenge.points,
        total_points: newPoints
      };
    });
    
    console.log('\n✅ Результат:', result);
    
  } catch (error) {
    console.error('❌ Ошибка исправления:', error);
  } finally {
    process.exit(0);
  }
}

fixKrisPoints();