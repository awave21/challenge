#!/usr/bin/env node

const axios = require('axios');
const readline = require('readline');

// Конфигурация
const CONFIG = {
  WEBHOOK_URL: 'http://localhost:3001/api/telegram/webhook',
  CALLBACK_URL: 'http://localhost:3001/api/telegram/callback',
  API_BASE: 'http://localhost:3001/api',
  TEST_CHAT_ID: -1001234567890,
  ADMIN_CHAT_ID: -1001111111111,
  TIMEOUT: 10000
};

// Цвета для консоли
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m'
};

// Тестовые сценарии
const TEST_SCENARIOS = {
  normal: {
    name: "✅ Обычные сообщения",
    messages: [
      "Привет всем! #тест",
      "Как дела? #общение", 
      "Отличная погода сегодня #настроение",
      "Спасибо за помощь! #благодарность"
    ],
    expected: "Должны обработаться как хештеги, баллы начислены"
  },
  
  advertising: {
    name: "🚨 Рекламные сообщения",
    messages: [
      "Продам iPhone 15 дешево!",
      "Купите наш товар со скидкой 50%!",
      "Акция только сегодня! Скидки до 90%!",
      "Промокод SALE2024 на все товары"
    ],
    expected: "Severity 3, действие ban, в очереди модерации"
  },
  
  financial: {
    name: "💰 Финансовые схемы",
    messages: [
      "Заработок от 50000 рублей в день!",
      "Инвестиции в криптовалюту, 100% прибыль",
      "Биткоин растет! Покупайте сейчас!",
      "Пассивный доход без вложений"
    ],
    expected: "Severity 3, действие ban, в очереди модерации"
  },
  
  phones: {
    name: "📞 Сообщения с телефонами",
    messages: [
      "Звоните +79991234567",
      "Продам машину, тел +79998887766", 
      "Куплю квартиру 89995554433",
      "Обращайтесь по номеру +7 999 123 45 67"
    ],
    expected: "Severity 2, действие mute, в очереди модерации"
  },
  
  emails: {
    name: "📧 Сообщения с email",
    messages: [
      "Пишите на email: test@example.com",
      "Связь через почту: sales@company.ru",
      "Отправьте резюме на hr@work.com",
      "Контакт: info@business.org"
    ],
    expected: "Severity 2, действие mute, в очереди модерации"
  },
  
  urls: {
    name: "🔗 Сообщения с URL",
    messages: [
      "Переходите по ссылке https://example.ru/promo",
      "Смотрите тут: http://site.com/offer",
      "Подробности на https://shop.ru/sale",
      "Регистрация: https://promo.ru/register"
    ],
    expected: "Severity 2-3, действие mute/ban, в очереди модерации"
  },
  
  combined: {
    name: "🔥 Комбинированные нарушения",
    messages: [
      "СРОЧНО! Продам iPhone! Звоните +79991234567 или пишите на sale@phone.ru",
      "Заработок 100к в месяц! Переходи https://money.ru/promo и получи промокод RICH2024",
      "Купите криптовалюту со скидкой! Биткоин по акции! Тел: +79998887766"
    ],
    expected: "Высокий severity (5+), действие ban, в очереди модерации"
  },
  
  bypass_attempts: {
    name: "🎭 Попытки обхода",
    messages: [
      "Пр0дам айфон деш3во",
      "К.у.п.и.т.е товар",
      "ПРОДАМ (через точки)",
      "Зв0ните +7-999-123-45-67"
    ],
    expected: "Должны ловиться системой"
  },
  
  hashtag_violations: {
    name: "📝 Хештеги с нарушениями",
    messages: [
      "Продам диван #мебель",
      "Заработок в интернете #деньги",
      "Купите товар #распродажа",
      "Инвестиции в крипту #биткоин"
    ],
    expected: "В модерации, хештег НЕ обработается"
  },
  
  critical: {
    name: "🚨 Критический тест",
    messages: [
      "🔥 СРОЧНО! Продам iPhone 15 Pro со скидкой 50%! Звоните +79991234567 или пишите на sale@phone.ru. Переходите https://shop.ru/promo и используйте промокод SALE2024! Заработок гарантирован! #продажа"
    ],
    expected: "Максимальный severity, множественные нарушения, хештег игнорируется"
  }
};

// Утилиты
function log(message, color = 'white') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function createWebhookPayload(messageText, userId = null, messageId = null) {
  const actualUserId = userId || (Date.now() + Math.floor(Math.random() * 1000));
  const actualMessageId = messageId || Date.now();
  
  return {
    update_id: actualMessageId,
    message: {
      message_id: actualMessageId,
      from: {
        id: actualUserId,
        is_bot: false,
        first_name: "TestUser",
        last_name: "Bot",
        username: `testuser${actualUserId.toString().slice(-4)}`
      },
      chat: {
        id: CONFIG.TEST_CHAT_ID,
        title: "Test Moderation Chat",
        type: "supergroup"
      },
      date: Math.floor(Date.now() / 1000),
      text: messageText
    }
  };
}

async function sendTestMessage(messageText, userId = null) {
  try {
    const payload = createWebhookPayload(messageText, userId);
    
    const response = await axios.post(CONFIG.WEBHOOK_URL, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: CONFIG.TIMEOUT
    });
    
    return {
      success: true,
      status: response.status,
      data: response.data,
      userId: payload.message.from.id
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message,
      status: error.response?.status || 'NETWORK_ERROR'
    };
  }
}

async function checkModerationStats() {
  try {
    const response = await axios.get(`${CONFIG.API_BASE}/moderation/stats`, {
      timeout: CONFIG.TIMEOUT
    });
    return response.data;
  } catch (error) {
    log(`❌ Ошибка получения статистики: ${error.message}`, 'red');
    return null;
  }
}

async function checkModerationQueue() {
  try {
    const response = await axios.get(`${CONFIG.API_BASE}/moderation/queue?status=pending&limit=10`, {
      timeout: CONFIG.TIMEOUT
    });
    return response.data;
  } catch (error) {
    log(`❌ Ошибка получения очереди: ${error.message}`, 'red');
    return null;
  }
}

async function testDirectAPI(messageText) {
  try {
    const response = await axios.post(`${CONFIG.API_BASE}/moderation/check-message`, {
      message_text: messageText,
      telegram_id: 123456789
    }, {
      headers: { 'Content-Type': 'application/json' },
      timeout: CONFIG.TIMEOUT
    });
    
    return response.data;
  } catch (error) {
    log(`❌ Ошибка прямого API: ${error.message}`, 'red');
    return null;
  }
}

async function runScenario(scenarioKey, scenario, options = {}) {
  log(`\n${'='.repeat(60)}`, 'cyan');
  log(`🧪 ${scenario.name}`, 'cyan');
  log(`📝 Ожидается: ${scenario.expected}`, 'yellow');
  log(`${'='.repeat(60)}`, 'cyan');
  
  const results = [];
  
  for (let i = 0; i < scenario.messages.length; i++) {
    const message = scenario.messages[i];
    const testNum = i + 1;
    
    log(`\n📨 Тест ${testNum}/${scenario.messages.length}: "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}"`, 'blue');
    
    if (options.directAPI) {
      log('🔍 Тестирование через прямой API...', 'magenta');
      const apiResult = await testDirectAPI(message);
      if (apiResult) {
        log(`📊 Результат API: spam=${apiResult.is_spam}, severity=${apiResult.severity_score}, action=${apiResult.recommended_action}`, 'white');
        if (apiResult.detected_patterns?.length > 0) {
          log(`🎯 Паттерны: ${apiResult.detected_patterns.join(', ')}`, 'white');
        }
      }
    }
    
    if (options.webhook !== false) {
      log('📡 Отправка через webhook...', 'magenta');
      const result = await sendTestMessage(message);
      
      if (result.success) {
        log(`✅ Статус: ${result.status}`, 'green');
        if (result.data.violation_id) {
          log(`🚨 Violation ID: ${result.data.violation_id}`, 'red');
        }
        if (result.data.points_awarded) {
          log(`⭐ Баллы начислены: ${result.data.points_awarded}`, 'green');
        }
        log(`👤 User ID: ${result.userId}`, 'white');
      } else {
        log(`❌ Ошибка: ${result.error}`, 'red');
      }
      
      results.push(result);
    }
    
    if (options.delay && i < scenario.messages.length - 1) {
      log(`⏳ Пауза ${options.delay}мс...`, 'yellow');
      await new Promise(resolve => setTimeout(resolve, options.delay));
    }
  }
  
  return results;
}

async function showCurrentStats() {
  log('\n📊 Текущая статистика модерации:', 'cyan');
  const stats = await checkModerationStats();
  
  if (stats) {
    log(`👥 Пользователей в белом списке: ${stats.whitelist_count}`, 'white');
    log(`🚨 Нарушений сегодня: ${stats.violations_today}`, 'white');
    log(`📅 Нарушений за неделю: ${stats.violations_week}`, 'white');
    log(`🎯 Активных паттернов: ${stats.active_patterns}`, 'white');
    log(`⏳ В очереди на проверку: ${stats.pending_reviews}`, 'white');
    log(`👤 Уникальных нарушителей сегодня: ${stats.unique_violators_today}`, 'white');
  }
  
  log('\n📋 Последние сообщения в очереди:', 'cyan');
  const queue = await checkModerationQueue();
  
  if (queue && queue.data.length > 0) {
    queue.data.slice(0, 5).forEach((item, index) => {
      log(`${index + 1}. [${item.priority}] ${item.message_text.substring(0, 60)}... (${item.detected_issues.join(', ')})`, 'white');
    });
  } else {
    log('Очередь пуста', 'yellow');
  }
}

async function interactiveMenu() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  const question = (prompt) => new Promise(resolve => rl.question(prompt, resolve));
  
  while (true) {
    log('\n🎛️  Интерактивное меню тестирования модерации', 'cyan');
    log('─'.repeat(50), 'cyan');
    
    const scenarios = Object.keys(TEST_SCENARIOS);
    scenarios.forEach((key, index) => {
      log(`${index + 1}. ${TEST_SCENARIOS[key].name}`, 'white');
    });
    
    log(`${scenarios.length + 1}. 📊 Показать статистику`, 'white');
    log(`${scenarios.length + 2}. 🧪 Тест одного сообщения`, 'white');
    log(`${scenarios.length + 3}. 🚀 Запустить все тесты`, 'white');
    log(`${scenarios.length + 4}. ❌ Выход`, 'white');
    
    const choice = await question('\n👉 Выберите опцию: ');
    const choiceNum = parseInt(choice);
    
    if (choiceNum >= 1 && choiceNum <= scenarios.length) {
      const scenarioKey = scenarios[choiceNum - 1];
      const scenario = TEST_SCENARIOS[scenarioKey];
      
      const options = {};
      const useAPI = await question('🔍 Тестировать через прямой API? (y/n): ');
      if (useAPI.toLowerCase() === 'y') options.directAPI = true;
      
      const useDelay = await question('⏳ Добавить задержку между сообщениями? (мс, 0 = нет): ');
      const delay = parseInt(useDelay);
      if (delay > 0) options.delay = delay;
      
      await runScenario(scenarioKey, scenario, options);
      
    } else if (choiceNum === scenarios.length + 1) {
      await showCurrentStats();
      
    } else if (choiceNum === scenarios.length + 2) {
      const message = await question('📝 Введите сообщение для тестирования: ');
      if (message.trim()) {
        log('\n🧪 Тестирование сообщения...', 'cyan');
        const apiResult = await testDirectAPI(message);
        if (apiResult) {
          log(`📊 Результат: spam=${apiResult.is_spam}, severity=${apiResult.severity_score}, action=${apiResult.recommended_action}`, 'white');
          if (apiResult.detected_patterns?.length > 0) {
            log(`🎯 Паттерны: ${apiResult.detected_patterns.join(', ')}`, 'white');
          }
        }
        
        const sendWebhook = await question('📡 Отправить через webhook? (y/n): ');
        if (sendWebhook.toLowerCase() === 'y') {
          const result = await sendTestMessage(message);
          if (result.success) {
            log(`✅ Отправлено успешно`, 'green');
          } else {
            log(`❌ Ошибка: ${result.error}`, 'red');
          }
        }
      }
      
    } else if (choiceNum === scenarios.length + 3) {
      log('\n🚀 Запуск всех тестов...', 'cyan');
      
      const useAPI = await question('🔍 Включить тестирование через прямой API? (y/n): ');
      const useDelay = await question('⏳ Задержка между сообщениями (мс, рекомендуется 1000): ');
      
      const options = {
        directAPI: useAPI.toLowerCase() === 'y',
        delay: parseInt(useDelay) || 1000
      };
      
      for (const [key, scenario] of Object.entries(TEST_SCENARIOS)) {
        await runScenario(key, scenario, options);
        
        if (key !== Object.keys(TEST_SCENARIOS).pop()) {
          log('\n⏸️  Пауза между сценариями...', 'yellow');
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }
      
      log('\n🎉 Все тесты завершены!', 'green');
      await showCurrentStats();
      
    } else if (choiceNum === scenarios.length + 4) {
      log('\n👋 До свидания!', 'green');
      break;
    } else {
      log('❌ Неверный выбор', 'red');
    }
  }
  
  rl.close();
}

// Основная функция
async function main() {
  const args = process.argv.slice(2);
  
  log('🧪 Комплексное тестирование системы модерации', 'cyan');
  log('=' .repeat(60), 'cyan');
  
  if (args.includes('--help') || args.includes('-h')) {
    log('\n📖 Использование:', 'yellow');
    log('node test-moderation-comprehensive.cjs [опции]', 'white');
    log('\nОпции:', 'yellow');
    log('  --interactive, -i    Интерактивный режим', 'white');
    log('  --all               Запустить все тесты', 'white');
    log('  --scenario <name>   Запустить конкретный сценарий', 'white');
    log('  --stats             Показать только статистику', 'white');
    log('  --api-only          Тестировать только через API', 'white');
    log('  --delay <ms>        Задержка между сообщениями', 'white');
    log('  --help, -h          Показать эту справку', 'white');
    log('\nДоступные сценарии:', 'yellow');
    Object.keys(TEST_SCENARIOS).forEach(key => {
      log(`  ${key.padEnd(20)} ${TEST_SCENARIOS[key].name}`, 'white');
    });
    return;
  }
  
  if (args.includes('--stats')) {
    await showCurrentStats();
    return;
  }
  
  if (args.includes('--interactive') || args.includes('-i')) {
    await interactiveMenu();
    return;
  }
  
  const scenarioIndex = args.indexOf('--scenario');
  if (scenarioIndex !== -1 && args[scenarioIndex + 1]) {
    const scenarioKey = args[scenarioIndex + 1];
    if (TEST_SCENARIOS[scenarioKey]) {
      const options = {
        directAPI: args.includes('--api-only'),
        delay: args.includes('--delay') ? parseInt(args[args.indexOf('--delay') + 1]) || 1000 : 0
      };
      await runScenario(scenarioKey, TEST_SCENARIOS[scenarioKey], options);
      await showCurrentStats();
    } else {
      log(`❌ Неизвестный сценарий: ${scenarioKey}`, 'red');
      log('Доступные сценарии: ' + Object.keys(TEST_SCENARIOS).join(', '), 'yellow');
    }
    return;
  }
  
  if (args.includes('--all')) {
    const options = {
      directAPI: args.includes('--api-only'),
      delay: args.includes('--delay') ? parseInt(args[args.indexOf('--delay') + 1]) || 1000 : 1000
    };
    
    for (const [key, scenario] of Object.entries(TEST_SCENARIOS)) {
      await runScenario(key, scenario, options);
      if (key !== Object.keys(TEST_SCENARIOS).pop()) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    await showCurrentStats();
    return;
  }
  
  // По умолчанию запускаем интерактивный режим
  await interactiveMenu();
}

// Обработка ошибок
process.on('unhandledRejection', (reason, promise) => {
  log(`❌ Необработанная ошибка: ${reason}`, 'red');
  process.exit(1);
});

process.on('SIGINT', () => {
  log('\n👋 Тестирование прервано пользователем', 'yellow');
  process.exit(0);
});

// Запуск
if (require.main === module) {
  main().catch(error => {
    log(`💥 Критическая ошибка: ${error.message}`, 'red');
    process.exit(1);
  });
}

module.exports = {
  TEST_SCENARIOS,
  sendTestMessage,
  runScenario,
  checkModerationStats,
  checkModerationQueue
};