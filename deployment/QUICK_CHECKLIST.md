# Быстрый чек-лист для переноса на новый сервер

## Подготовка (до начала работ)

- [ ] Новый сервер готов (Ubuntu/Debian)
- [ ] Домен настроен и указывает на новый сервер
- [ ] SSH доступ к новому серверу настроен
- [ ] Создан новый Telegram бот через @BotFather
- [ ] Создан новый Telegram канал

## Настройка сервера (выполнить один раз)

- [ ] Запустить: `sudo ./deployment/server-setup.sh your-domain.com username`
- [ ] Установить пароль: `sudo passwd username`
- [ ] Настроить SSH ключи
- [ ] Создать базу данных: `sudo -u postgres psql -f deployment/database-setup.sql`
- [ ] Импортировать схему: `psql -U username -d challengearsenbot -f schema.sql`

## Настройка проекта

- [ ] Клонировать проект: `git clone --bare repo.git ChallengeArsenBot.git`
- [ ] Создать рабочую копию: `git clone ChallengeArsenBot.git ChallengeArsenBot`
- [ ] Настроить Git hook: `cp deployment/deploy-hook.sh ChallengeArsenBot.git/hooks/post-receive`
- [ ] Сделать hook исполняемым: `chmod +x ChallengeArsenBot.git/hooks/post-receive`

## Конфигурация

- [ ] Создать .env: `cp deployment/env.production.template .env`
- [ ] Заполнить все переменные в .env файле:
  - [ ] Домен
  - [ ] База данных (пользователь, пароль)
  - [ ] JWT и Session секреты
  - [ ] Telegram бот токен
  - [ ] Telegram канал настройки
  - [ ] Admin ID и Chat ID

## Веб-сервер

**Автоматическая настройка (рекомендуется):**
- [ ] Запустить: `sudo ./deployment/configure-domain.sh your-domain.com username`

**Или ручная настройка:**
- [ ] Настроить Nginx: `sudo cp deployment/nginx-template.conf /etc/nginx/sites-available/domain.com`
- [ ] Заменить домен: `sudo sed -i 's/YOUR_DOMAIN_HERE/your-domain.com/g' /etc/nginx/sites-available/domain.com`
- [ ] Активировать сайт: `sudo ln -s /etc/nginx/sites-available/domain.com /etc/nginx/sites-enabled/`
- [ ] Проверить конфигурацию: `sudo nginx -t`
- [ ] Перезагрузить Nginx: `sudo systemctl reload nginx`
- [ ] Получить SSL: `sudo certbot --nginx -d your-domain.com`

## PM2 и systemd

- [ ] Настроить PM2: `cp deployment/ecosystem.production.cjs ecosystem.config.cjs`
- [ ] Установить зависимости: `npm ci`
- [ ] Собрать проект: `npm run build`
- [ ] Развернуть фронтенд: `sudo cp -r dist/* /var/www/html/`
- [ ] Запустить PM2: `pm2 start ecosystem.config.cjs`
- [ ] Сохранить PM2: `pm2 save`
- [ ] Настроить systemd: `sudo cp deployment/challengearsenbot.service.template /etc/systemd/system/challengearsenbot.service`
- [ ] Активировать сервис: `sudo systemctl enable challengearsenbot && sudo systemctl start challengearsenbot`

## Telegram бот

- [ ] Обновить webhook: `node update-webhook.cjs`
- [ ] Проверить статус бота
- [ ] Протестировать команды в канале

## Автоматическое развертывание

- [ ] Добавить remote на локальной машине: `git remote add production user@server:/path/to/repo.git`
- [ ] Протестировать развертывание: `git push production main`

## Финальная проверка

- [ ] Сайт открывается: https://your-domain.com
- [ ] API работает: https://your-domain.com/api/health
- [ ] PM2 статус: `pm2 status`
- [ ] Логи без ошибок: `pm2 logs challengearsenbot-api`
- [ ] Telegram бот отвечает
- [ ] Модерация работает
- [ ] Автоматическое развертывание работает

## Полезные команды для проверки

```bash
# Статус сервисов
sudo systemctl status challengearsenbot nginx postgresql

# Логи
pm2 logs challengearsenbot-api
tail -f /var/log/nginx/your-domain.error.log

# Тест базы данных
psql -U username -d challengearsenbot -c "SELECT COUNT(*) FROM users;"

# Тест API
curl https://your-domain.com/api/health

# Развертывание
git push production main
```

## Что делать при проблемах

1. **Сайт не открывается** → Проверить Nginx: `sudo nginx -t && sudo systemctl status nginx`
2. **API не работает** → Проверить PM2: `pm2 status && pm2 logs challengearsenbot-api`
3. **База данных недоступна** → Проверить PostgreSQL: `sudo systemctl status postgresql`
4. **Бот не отвечает** → Проверить webhook и токен в .env
5. **Развертывание не работает** → Проверить права на Git hook: `ls -la ChallengeArsenBot.git/hooks/`

Готово! Следуй этому чек-листу пошагово, и у тебя будет рабочий сервер с автоматическим развертыванием.