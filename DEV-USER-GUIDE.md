# Руководство по работе с dev пользователем

## Зачем нужен dev пользователь?

При работе с Docker контейнерами от root пользователя возникают проблемы с правами доступа:

- Файлы создаются с правами root:root
- Обычный пользователь не может редактировать файлы проекта
- Возникают конфликты прав доступа при разработке
- Небезопасно работать от root в повседневной разработке

## Автоматическая настройка

### 1. Запуск скрипта настройки

```bash
# Запустите от root пользователя
sudo ./setup-dev-user.sh
```

Скрипт автоматически:

- ✅ Создаст пользователя `dev`
- ✅ Добавит его в группы `docker` и `sudo`
- ✅ Скопирует проект в `/home/dev/ChallengeArsenBot`
- ✅ Настроит правильные права доступа
- ✅ Добавит UID/GID в `.env` файл
- ✅ Создаст полезные алиасы
- ✅ Настроит sudo права для Docker команд

### 2. Переключение на dev пользователя

```bash
# Переключение на dev пользователя
su - dev

# Переход в проект
cdp  # алиас для cd ~/ChallengeArsenBot
```

## Работа с проектом

### Быстрые команды (алиасы)

```bash
# Nginx Proxy Manager
npm-start     # Запуск NPM
npm-stop      # Остановка NPM
npm-status    # Статус контейнеров
npm-logs      # Просмотр логов
npm-backup    # Резервное копирование

# Docker
dps           # docker ps
dpa           # docker ps -a
dc            # docker-compose
dcu           # docker-compose up -d
dcd           # docker-compose down
dcl           # docker-compose logs -f

# Навигация
cdp           # cd ~/ChallengeArsenBot
ll            # ls -alF
```

### Запуск проекта

```bash
# Переход в проект
cdp

# Запуск Nginx Proxy Manager
npm-start

# Или полная команда
./npm-manager.sh start
```

## Права доступа

### Как это работает

1. **UID/GID в .env**: Скрипт автоматически добавляет ваши UID/GID в `.env` файл
2. **Docker Compose**: Использует переменные `USER_ID` и `GROUP_ID` для правильных прав
3. **Init контейнер**: Настраивает права доступа перед запуском основных сервисов
4. **PostgreSQL**: Специальная обработка для корректной работы базы данных

### Структура прав доступа

```
/home/dev/ChallengeArsenBot/
├── data/          # dev:dev (1000:1000)
├── postgres/      # postgres:postgres (999:999)
├── letsencrypt/   # dev:dev (1000:1000)
└── *.sh           # dev:dev с правами на выполнение
```

## Ручная настройка (если нужно)

### Создание пользователя вручную

```bash
# Создание пользователя
sudo useradd -m -s /bin/bash dev
sudo passwd dev

# Добавление в группы
sudo usermod -aG docker,sudo dev

# Копирование проекта
sudo cp -r /root/ChallengeArsenBot /home/dev/
sudo chown -R dev:dev /home/dev/ChallengeArsenBot
```

### Настройка .env файла

```bash
# Получение UID/GID
id dev

# Добавление в .env
echo "USER_ID=1000" >> .env
echo "GROUP_ID=1000" >> .env
```

## Устранение проблем

### Проблемы с правами доступа

```bash
# Проверка текущих прав
ls -la data/ postgres/ letsencrypt/

# Исправление прав для dev пользователя
sudo chown -R dev:dev data/ letsencrypt/
sudo chown -R 999:999 postgres/

# Перезапуск с правильными правами
./npm-manager.sh stop
./npm-manager.sh start
```

### Проблемы с Docker

```bash
# Проверка принадлежности к группе docker
groups

# Если нет группы docker
sudo usermod -aG docker dev
# Перелогиньтесь после этого

# Проверка Docker
docker ps
```

### Проблемы с PostgreSQL

```bash
# Проверка логов PostgreSQL
docker-compose logs db

# Очистка данных PostgreSQL (ОСТОРОЖНО!)
./npm-manager.sh stop
sudo rm -rf postgres/
./npm-manager.sh start
```

## Безопасность

### Рекомендации

1. **Не работайте от root** в повседневной разработке
2. **Используйте dev пользователя** для всех операций разработки
3. **Регулярно обновляйте пароли** в `.env` файле
4. **Ограничьте SSH доступ** только для необходимых пользователей
5. **Используйте SSH ключи** вместо паролей для удаленного доступа

### Настройка SSH для dev пользователя

```bash
# Переключение на dev пользователя
su - dev

# Создание SSH ключей
ssh-keygen -t ed25519 -C "dev@your-server"

# Настройка authorized_keys (если нужно)
mkdir -p ~/.ssh
chmod 700 ~/.ssh
# Добавьте ваш публичный ключ в ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

## Интеграция с IDE

### VS Code Remote

```json
// .vscode/settings.json
{
  "remote.SSH.defaultExtensions": [
    "ms-vscode.vscode-typescript-next",
    "bradlc.vscode-tailwindcss",
    "ms-vscode.vscode-json"
  ],
  "remote.SSH.configFile": "~/.ssh/config"
}
```

### SSH Config

```bash
# ~/.ssh/config
Host your-server-dev
    HostName your-server-ip
    User dev
    Port 22
    IdentityFile ~/.ssh/id_ed25519
```

## Мониторинг и логи

### Полезные команды для мониторинга

```bash
# Статус всех контейнеров
npm-status

# Логи в реальном времени
npm-logs

# Использование ресурсов
docker stats

# Размер данных
du -sh data/ postgres/ letsencrypt/
```

### Автоматическое резервное копирование

```bash
# Создание cron задачи для резервного копирования
crontab -e

# Добавьте строку для ежедневного бэкапа в 2:00
0 2 * * * cd /home/dev/ChallengeArsenBot && ./npm-manager.sh backup
```

## Заключение

Использование dev пользователя обеспечивает:

- ✅ Безопасную разработку без root прав
- ✅ Правильные права доступа к файлам
- ✅ Удобную работу с Docker контейнерами
- ✅ Простое управление проектом через алиасы
- ✅ Корректную работу с PostgreSQL

После настройки вы можете полностью работать от dev пользователя без необходимости использования sudo для повседневных задач разработки.
