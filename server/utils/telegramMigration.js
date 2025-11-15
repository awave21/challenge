const { query, transaction } = require('../config/database');

/**
 * Функция для миграции данных из telegram_users в users при первом входе
 */
async function migrateTelegramUserToMainSystem(telegramId, client) {
  // Проверяем, есть ли пользователь в telegram_users
  const telegramUserResult = await client.query(
    'SELECT * FROM telegram_users WHERE telegram_id = $1 AND is_migrated_to_users = false',
    [telegramId]
  );
  
  if (telegramUserResult.rows.length === 0) {
    return null; // Нет данных для миграции
  }
  
  const telegramUser = telegramUserResult.rows[0];
  
  // Проверяем, существует ли уже пользователь в основной таблице
  const existingUser = await client.query(
    'SELECT id FROM users WHERE telegram_id = $1',
    [telegramId]
  );
  
  let userId;
  
  if (existingUser.rows.length > 0) {
    userId = existingUser.rows[0].id;
  } else {
    // Создаем пользователя в основной таблице с накопленными баллами
    const newUserResult = await client.query(
      `INSERT INTO users (telegram_id, username, first_name, last_name, points, is_blocked, joined_at, last_activity)
       VALUES ($1, $2, $3, $4, $5, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id`,
      [
        telegramUser.telegram_id,
        telegramUser.username,
        telegramUser.first_name,
        telegramUser.last_name,
        telegramUser.total_points
      ]
    );
    userId = newUserResult.rows[0].id;
  }
  
  // Мигрируем заявки из telegram_submissions в submissions
  const telegramSubmissions = await client.query(
    'SELECT * FROM telegram_submissions WHERE telegram_user_id = $1 AND is_migrated_to_submissions = false',
    [telegramUser.id]
  );
  
  for (const submission of telegramSubmissions.rows) {
    await client.query(
      `INSERT INTO submissions (user_id, challenge_id, message_text, hashtags, points_awarded, submitted_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        userId,
        submission.challenge_id,
        submission.message_text,
        submission.hashtags,
        submission.points_awarded,
        submission.submitted_at
      ]
    );
    
    // Помечаем заявку как мигрированную
    await client.query(
      'UPDATE telegram_submissions SET is_migrated_to_submissions = true WHERE id = $1',
      [submission.id]
    );
  }
  
  // Помечаем пользователя как мигрированного
  await client.query(
    'UPDATE telegram_users SET is_migrated_to_users = true WHERE id = $1',
    [telegramUser.id]
  );
  
  console.log(`✅ Migrated telegram user ${telegramId} to main system with ${telegramUser.total_points} points`);
  
  return {
    user_id: userId,
    migrated_points: telegramUser.total_points,
    migrated_submissions: telegramSubmissions.rows.length
  };
}

module.exports = {
  migrateTelegramUserToMainSystem
};