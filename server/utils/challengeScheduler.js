const { query } = require('../config/database');
const { sendNewChallengeNotification } = require('./telegramNotifications');

class ChallengeScheduler {
  constructor() {
    this.intervalId = null;
    this.isRunning = false;
    this.checkInterval = 60000; // Проверяем каждую минуту
  }

  start() {
    if (this.isRunning) {
      console.log('⚠️ Challenge scheduler is already running');
      return;
    }

    console.log('⏰ Starting challenge scheduler...');
    this.isRunning = true;
    
    // Запускаем первую проверку сразу
    this.checkScheduledChallenges();
    
    // Устанавливаем интервал для регулярных проверок
    this.intervalId = setInterval(() => {
      this.checkScheduledChallenges();
    }, this.checkInterval);
    
    console.log(`✅ Challenge scheduler started (checking every ${this.checkInterval / 1000}s)`);
  }

  stop() {
    if (!this.isRunning) {
      console.log('⚠️ Challenge scheduler is not running');
      return;
    }

    console.log('⏰ Stopping challenge scheduler...');
    
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    
    this.isRunning = false;
    console.log('✅ Challenge scheduler stopped');
  }

  async checkScheduledChallenges() {
    try {
      // Находим задания, которые нужно опубликовать
      const result = await query(`
        SELECT id, title, description, hashtag, points, date, publish_at
        FROM challenges
        WHERE is_published = false 
          AND publish_at IS NOT NULL 
          AND publish_at <= CURRENT_TIMESTAMP
        ORDER BY publish_at ASC
      `);

      if (result.rows.length === 0) {
        return; // Нет заданий для публикации
      }

      console.log(`📅 Found ${result.rows.length} challenge(s) ready for publication`);

      for (const challenge of result.rows) {
        await this.publishChallenge(challenge);
      }
    } catch (error) {
      console.error('❌ Error checking scheduled challenges:', error);
    }
  }

  async publishChallenge(challenge) {
    try {
      console.log(`📤 Publishing scheduled challenge: ${challenge.title}`);

      // Обновляем статус публикации
      await query(`
        UPDATE challenges
        SET is_published = true, published_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [challenge.id]);

      // Отправляем уведомление админам
      try {
        await sendNewChallengeNotification({
          title: challenge.title,
          description: challenge.description,
          hashtag: challenge.hashtag,
          points: challenge.points,
          date: challenge.date
        });
        console.log(`✅ Challenge "${challenge.title}" published and notification sent`);
      } catch (notificationError) {
        console.error(`❌ Failed to send notification for challenge "${challenge.title}":`, notificationError);
        // Задание все равно считается опубликованным
      }
    } catch (error) {
      console.error(`❌ Error publishing challenge "${challenge.title}":`, error);
    }
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      checkInterval: this.checkInterval,
      nextCheck: this.intervalId ? new Date(Date.now() + this.checkInterval) : null
    };
  }
}

// Создаем единственный экземпляр планировщика
const challengeScheduler = new ChallengeScheduler();

module.exports = challengeScheduler;