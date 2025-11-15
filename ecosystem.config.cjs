/**
 * PM2 PRODUCTION CONFIGURATION
 * Обеспечивает круглосуточную работу сервера с автоматическим перезапуском
 */

module.exports = {
  apps: [{
    name: 'challengearsenbot-api',
    script: './server/index.js',
    cwd: '/home/dev/ChallengeArsenBot',
    
    // Production настройки
    instances: 1,
    exec_mode: 'fork',
    
    // Автоматический перезапуск
    autorestart: true,
    watch: false, // В production не нужно watch файлов
    max_memory_restart: '1G',
    
    // Переменные окружения - берутся из .env файла
    env: {
      PORT: 3001
    },
    
    // Логирование
    log_file: '/home/dev/ChallengeArsenBot/logs/combined.log',
    out_file: '/home/dev/ChallengeArsenBot/logs/out.log',
    error_file: '/home/dev/ChallengeArsenBot/logs/error.log',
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