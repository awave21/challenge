# Полное руководство по переносу ChallengeArsenBot на новый сервер

## Обзор процесса

Этот гайд поможет тебе перенести проект на новый сервер с другим доменом и каналом, настроив автоматическое развертывание через Git.

## Что у нас есть

- ✅ Рабочий проект на текущем сервере
- ✅ Конфигурационные файлы для нового сервера
- ✅ Скрипты автоматизации

## Что нужно подготовить

- 🆕 Новый сервер (Ubuntu/Debian)
- 🆕 Новый домен
- 🆕 Новый Telegram бот
- 🆕 Новый Telegram канал

## Пошаговая инструкция

### Шаг 1: Подготовка нового сервера

1. **Запустите скрипт настройки сервера:**
   ```bash
   # На новом сервере
   chmod +x deployment/server-setup.sh
   sudo ./deployment/server-setup.sh your-new-domain.com your-username
   ```

2. **Установите пароль для пользователя:**
   ```bash
   sudo passwd your-username
   ```

3. **Настройте SSH ключи для безопасного доступа**

### Шаг 2: Настройка базы данных

1. **Создайте базу данных:**
   ```bash
   # Отредактируйте файл, заменив YOUR_USER и YOUR_PASSWORD
   nano deployment/database-setup.sql
   
   # Выполните скрипт
   sudo -u postgres psql -f deployment/database-setup.sql
   ```

2. **Импортируйте схему:**
   ```bash
   psql -U your-username -d challengearsenbot -f schema.sql
   ```

### Шаг 3: Настройка Git репозитория

1. **Создайте bare репозиторий на сервере:**
   ```bash
   # На новом сервере
   cd /home/your-username
   git clone --bare https://github.com/your-username/ChallengeArsenBot.git ChallengeArsenBot.git
   ```

2. **Настройте рабочую копию:**
   ```bash
   git clone ChallengeArsenBot.git ChallengeArsenBot
   cd ChallengeArsenBot
   ```

3. **Установите Git hook для автоматического развертывания:**
   ```bash
   # Отредактируйте переменные в файле
   nano deployment/deploy-hook.sh
   
   # Скопируйте как Git hook
   cp deployment/deploy-hook.sh ChallengeArsenBot.git/hooks/post-receive
   chmod +x ChallengeArsenBot.git/hooks/post-receive
   ```

### Шаг 4: Настройка переменных окружения

1. **Создайте .env файл:**
   ```bash
   cp deployment/env.production.template .env
   nano .env
   ```

2. **Заполните все переменные:**
   - `YOUR_DOMAIN_HERE` → ваш новый домен
   - `YOUR_DB_USER` → имя пользователя БД
   - `YOUR_STRONG_DB_PASSWORD` → пароль БД
   - `JWT_SECRET` → новый секрет (32+ символов)
   - `SESSION_SECRET` → новый секрет (32+ символов)
   - Telegram настройки для нового бота и канала

### Шаг 5: Создание нового Telegram бота

1. **Создайте бота через @BotFather:**
   ```
   /newbot
   Название: Your New Bot
   Username: your_new_bot
   ```

2. **Получите токен и добавьте в .env**

3. **Настройте webhook:**
   ```bash
   node update-webhook.cjs
   ```

### Шаг 6: Настройка веб-сервера

1. **Настройте Nginx:**
   ```bash
   # Отредактируйте домен в файле
   nano deployment/nginx-template.conf
   
   # Скопируйте конфигурацию
   sudo cp deployment/nginx-template.conf /etc/nginx/sites-available/your-domain.com
   sudo ln -s /etc/nginx/sites-available/your-domain.com /etc/nginx/sites-enabled/
   
   # Проверьте конфигурацию
   sudo nginx -t
   sudo systemctl reload nginx
   ```

2. **Получите SSL сертификат:**
   ```bash
   sudo certbot --nginx -d your-domain.com
   ```

### Шаг 7: Настройка PM2 и systemd

1. **Настройте PM2:**
   ```bash
   # Отредактируйте пути в файле
   nano deployment/ecosystem.production.cjs
   
   # Скопируйте как основную конфигурацию
   cp deployment/ecosystem.production.cjs ecosystem.config.cjs
   
   # Запустите приложение
   pm2 start ecosystem.config.cjs
   pm2 save
   ```

2. **Настройте systemd сервис:**
   ```bash
   # Отредактируйте пользователя в файле
   nano deployment/challengearsenbot.service.template
   
   # Установите сервис
   sudo cp deployment/challengearsenbot.service.template /etc/systemd/system/challengearsenbot.service
   sudo systemctl daemon-reload
   sudo systemctl enable challengearsenbot
   sudo systemctl start challengearsenbot
   ```

### Шаг 8: Первое развертывание

1. **Установите зависимости и соберите проект:**
   ```bash
   npm ci
   npm run build
   sudo cp -r dist/* /var/www/html/
   sudo chown -R www-data:www-data /var/www/html
   ```

2. **Запустите сервер:**
   ```bash
   pm2 restart challengearsenbot-api
   ```

### Шаг 9: Настройка автоматического развертывания

1. **На локальной машине добавьте новый remote:**
   ```bash
   git remote add production your-username@your-server:/home/your-username/ChallengeArsenBot.git
   ```

2. **Теперь для развертывания просто делайте:**
   ```bash
   git push production main
   ```

## Проверка работы

1. **Проверьте сайт:** https://your-domain.com
2. **Проверьте API:** https://your-domain.com/api/health
3. **Проверьте PM2:** `pm2 status`
4. **Проверьте логи:** `pm2 logs challengearsenbot-api`

## Полезные команды

```bash
# Статус сервисов
sudo systemctl status challengearsenbot
sudo systemctl status nginx
sudo systemctl status postgresql

# Логи
pm2 logs challengearsenbot-api
tail -f /var/log/nginx/your-domain.com.error.log

# Перезапуск
pm2 restart challengearsenbot-api
sudo systemctl reload nginx

# Обновление через Git
git push production main
```

## Что дальше?

После успешного развертывания:

1. **Настройте мониторинг** (опционально)
2. **Настройте бэкапы базы данных**
3. **Протестируйте все функции**
4. **Обновите DNS записи** для нового домена

## Troubleshooting

### Проблемы с правами доступа
```bash
sudo chown -R your-username:your-username /home/your-username/ChallengeArsenBot
sudo chown -R www-data:www-data /var/www/html
```

### Проблемы с базой данных
```bash
# Проверьте подключение
psql -U your-username -d challengearsenbot -c "SELECT version();"
```

### Проблемы с Nginx
```bash
sudo nginx -t
sudo systemctl status nginx
tail -f /var/log/nginx/error.log
```

Готово! Теперь у тебя есть полная настройка для переноса проекта на новый сервер с автоматическим развертыванием.