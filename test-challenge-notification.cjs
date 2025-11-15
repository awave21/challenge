const { sendNewChallengeNotification } = require('./server/utils/telegramNotifications');

async function testChallengeNotification() {
  console.log('🧪 Тестируем отправку уведомления о новом задании...');
  
  const testChallenge = {
    title: 'Тестовое задание',
    description: 'Это тестовое задание для проверки уведомлений',
    hashtag: 'test2024',
    points: 100,
    date: new Date().toISOString().split('T')[0]
  };
  
  try {
    const result = await sendNewChallengeNotification(testChallenge);
    
    if (result) {
      console.log('✅ Уведомление успешно отправлено!');
    } else {
      console.log('❌ Не удалось отправить уведомление');
    }
  } catch (error) {
    console.error('❌ Ошибка при отправке уведомления:', error.message);
  }
}

testChallengeNotification();