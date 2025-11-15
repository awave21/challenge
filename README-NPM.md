# Nginx Proxy Manager - Руководство по установке и настройке

## Описание

Nginx Proxy Manager - это простой в использовании инструмент для управления обратными прокси с красивым веб-интерфейсом. Он позволяет легко настраивать SSL-сертификаты, управлять доменами и маршрутизацией трафика.

## Предварительные требования

- Docker и Docker Compose установлены на вашей системе
- Открытые порты 80, 443 и 81 (или настроенные в .env файле)
- Доменное имя, указывающее на ваш сервер (для SSL-сертификатов)

## Установка

### 1. Клонирование и подготовка

```bash
# Убедитесь, что вы находитесь в директории проекта
cd /root/ChallengeArsenBot

# Проверьте наличие необходимых файлов
ls -la docker-compose.yml .env
```

### 2. Настройка переменных окружения

Отредактируйте файл `.env` согласно вашим требованиям:

```bash
# Откройте файл для редактирования
nano .env
```

Основные параметры для настройки:

- `MYSQL_ROOT_PASSWORD` - пароль root для базы данных
- `MYSQL_PASSWORD` - пароль пользователя npm
- `NPM_ADMIN_PORT` - порт для веб-интерфейса (по умолчанию 81)

### 3. Запуск контейнеров

```bash
# Запуск в фоновом режиме
docker-compose up -d

# Проверка статуса контейнеров
docker-compose ps

# Просмотр логов
docker-compose logs -f nginx-proxy-manager
```

## Первоначальная настройка

### 1. Доступ к веб-интерфейсу

После запуска откройте в браузере:

```
http://your-server-ip:81
```

### 2. Данные для входа по умолчанию

```
Email:    admin@example.com
Password: changeme
```

**ВАЖНО:** Сразу после первого входа измените email и пароль!

### 3. Первоначальная конфигурация

1. Войдите в систему с данными по умолчанию
2. Перейдите в раздел "Users" → "Edit" для admin пользователя
3. Измените email и пароль на безопасные
4. Сохраните изменения

## Основные функции

### Создание Proxy Host

1. Перейдите в "Hosts" → "Proxy Hosts"
2. Нажмите "Add Proxy Host"
3. Заполните поля:
   - **Domain Names**: ваш домен (например, app.example.com)
   - **Scheme**: http или https
   - **Forward Hostname/IP**: IP адрес вашего приложения
   - **Forward Port**: порт вашего приложения

### Настройка SSL сертификатов

1. В настройках Proxy Host перейдите на вкладку "SSL"
2. Выберите "Request a new SSL Certificate"
3. Включите "Force SSL" и "HTTP/2 Support"
4. Введите email для Let's Encrypt
5. Согласитесь с условиями использования

### Настройка редиректов

1. Перейдите в "Hosts" → "Redirection Hosts"
2. Нажмите "Add Redirection Host"
3. Настройте редирект с одного домена на другой

## Управление контейнерами

### Основные команды

```bash
# Запуск
docker-compose up -d

# Остановка
docker-compose down

# Перезапуск
docker-compose restart

# Обновление образов
docker-compose pull
docker-compose up -d

# Просмотр логов
docker-compose logs -f

# Очистка (ОСТОРОЖНО: удалит все данные)
docker-compose down -v
```

### Резервное копирование

```bash
# Создание резервной копии данных
tar -czf npm-backup-$(date +%Y%m%d).tar.gz data/ postgres/ letsencrypt/

# Восстановление из резервной копии
tar -xzf npm-backup-YYYYMMDD.tar.gz
```

## Безопасность

### Рекомендации по безопасности

1. **Измените пароли по умолчанию** в файле `.env` (особенно `POSTGRES_PASSWORD`)
2. **Ограничьте доступ к портам 81 и 5432** через файрвол
3. **Используйте сильные пароли** для всех учетных записей
4. **Регулярно обновляйте** Docker образы
5. **Настройте мониторинг** логов на подозрительную активность

### Настройка файрвола (UFW)

```bash
# Разрешить HTTP и HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Ограничить доступ к админ-панели только с определенного IP
sudo ufw allow from YOUR_IP to any port 81
```

## Интеграция с существующими приложениями

### Пример настройки для React приложения

Если ваше React приложение запущено на порту 3000:

1. Domain Names: `your-domain.com`
2. Forward Hostname/IP: `localhost` или `127.0.0.1`
3. Forward Port: `3000`
4. Включите SSL сертификат

### Пример настройки для API

Для API на порту 8000:

1. Domain Names: `api.your-domain.com`
2. Forward Hostname/IP: `localhost`
3. Forward Port: `8000`
4. В разделе "Advanced" добавьте заголовки:
   ```
   proxy_set_header Host $host;
   proxy_set_header X-Real-IP $remote_addr;
   proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
   proxy_set_header X-Forwarded-Proto $scheme;
   ```

## Устранение неполадок

### Частые проблемы

1. **Контейнер не запускается**

   ```bash
   docker-compose logs nginx-proxy-manager
   ```

2. **Не удается получить SSL сертификат**

   - Проверьте, что домен указывает на ваш сервер
   - Убедитесь, что порты 80 и 443 открыты
   - Проверьте логи Let's Encrypt

3. **502 Bad Gateway**
   - Проверьте, что целевое приложение запущено
   - Убедитесь в правильности IP и порта
   - Проверьте сетевые настройки Docker

### Полезные команды для диагностики

```bash
# Проверка портов
netstat -tlnp | grep -E ':(80|443|81)'

# Проверка DNS
nslookup your-domain.com

# Тест подключения к целевому приложению
curl -I http://localhost:3000
```

## Дополнительные ресурсы

- [Официальная документация](https://nginxproxymanager.com/)
- [GitHub репозиторий](https://github.com/NginxProxyManager/nginx-proxy-manager)
- [Docker Hub](https://hub.docker.com/r/jc21/nginx-proxy-manager)

## Поддержка

При возникновении проблем:

1. Проверьте логи контейнеров
2. Убедитесь в правильности конфигурации
3. Проверьте сетевые настройки
4. Обратитесь к официальной документации
