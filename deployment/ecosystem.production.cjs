/**
 * PM2 PRODUCTION CONFIGURATION для нового сервера
 * Обеспечивает круглосуточную работу сервера с автоматическим перезапуском
 * 
 * Использование:
 * 1. Скопируйте этот файл как ecosystem.config.cjs в корень проекта на продакшн сервере
 * 2. Измените пути и настройки под ваш сервер
 * 3. Запустите: pm2 start ecosystem.config.cjs
 */

module.exports = {
  apps: [{
    name: 'challengearsenbot-api',
    script: './server/index.js',
    cwd: '/home/YOUR_USER/ChallengeArsenBot',
    
    // Production настройки
    instances: 1,
    exec_mode: 'fork',
    
    // Автоматический перезапуск
    autorestart: true,
    watch: false, // В production не нужно watch файлов
    max_memory_restart: '1G',
    
    // Переменные окружения - берутся из .env файла
    env: {
      NODE_ENV: 'production',
      PORT: 3001
    },
    
    // Логирование
    log_file: '/home/YOUR_USER/ChallengeArsenBot/logs/combined.log',
    out_file: '/home/YOUR_USER/ChallengeArsenBot/logs/out.log',
    error_file: '/home/YOUR_USER/ChallengeArsenBot/logs/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    
    // Graceful shutdown
    kill_timeout: 5000,
    listen_timeout: 3000,
    
    // Restart policy
    min_uptime: '10s',
    max_restarts: 10,
    restart_delay: 4000,
    
    // Monitoring
    pmx: true,
    
    // Ignore watch (для безопасности)
    ignore_watch: [
      'node_modules',
      'logs',
      '.git',
      '*.log'
    ]
  }]
};