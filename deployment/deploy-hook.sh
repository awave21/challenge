#!/bin/bash

# Git Post-Receive Hook для автоматического развертывания
# Этот скрипт запускается автоматически при push в Git репозиторий
# 
# Установка:
# 1. Скопируйте этот файл в .git/hooks/post-receive на продакшн сервере
# 2. Сделайте его исполняемым: chmod +x .git/hooks/post-receive
# 3. Настройте переменные ниже под ваш сервер

set -e

# Конфигурация (ИЗМЕНИТЕ под ваш сервер)
PROJECT_DIR="/home/YOUR_USER/ChallengeArsenBot"
WEB_DIR="/var/www/html"
USER="YOUR_USER"
DOMAIN="YOUR_DOMAIN_HERE"

# Цвета для логов
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_status() {
    echo -e "${GREEN}✅ [$(date '+%Y-%m-%d %H:%M:%S')] $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  [$(date '+%Y-%m-%d %H:%M:%S')] $1${NC}"
}

print_error() {
    echo -e "${RED}❌ [$(date '+%Y-%m-%d %H:%M:%S')] $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  [$(date '+%Y-%m-%d %H:%M:%S')] $1${NC}"
}

# Логирование в файл
DEPLOY_LOG="$PROJECT_DIR/logs/deploy.log"
exec > >(tee -a "$DEPLOY_LOG")
exec 2>&1

print_info "🚀 Начинаем автоматическое развертывание..."

# Переходим в рабочую директорию
cd "$PROJECT_DIR"

# Обновляем код из Git
print_status "Обновление кода из Git..."
git --git-dir="$PROJECT_DIR/.git" --work-tree="$PROJECT_DIR" checkout -f

# Устанавливаем/обновляем зависимости
print_status "Установка зависимостей..."
npm ci --production=false

# Собираем фронтенд
print_status "Сборка фронтенда..."
if npm run build; then
    print_status "Фронтенд собран успешно"
else
    print_error "Ошибка сборки фронтенда!"
    exit 1
fi

# Создаем бэкап текущего фронтенда
BACKUP_DIR="/var/www/html.backup.$(date +%Y%m%d_%H%M%S)"
if sudo cp -r "$WEB_DIR" "$BACKUP_DIR" 2>/dev/null; then
    print_status "Создан бэкап фронтенда: $BACKUP_DIR"
else
    print_warning "Не удалось создать бэкап фронтенда"
fi

# Развертываем новый фронтенд
print_status "Развертывание фронтенда..."
if sudo cp -r dist/* "$WEB_DIR/"; then
    print_status "Фронтенд развернут успешно"
else
    print_error "Ошибка развертывания фронтенда!"
    exit 1
fi

# Устанавливаем правильные права доступа
sudo chown -R www-data:www-data "$WEB_DIR"

# Перезапускаем бэкенд через PM2
print_status "Перезапуск бэкенда..."
if pm2 restart challengearsenbot-api; then
    print_status "Бэкенд перезапущен успешно"
else
    print_error "Ошибка перезапуска бэкенда!"
    exit 1
fi

# Ждем запуска сервера
sleep 3

# Проверяем статус сервера
if pm2 show challengearsenbot-api | grep -q "online"; then
    print_status "Бэкенд работает корректно"
else
    print_error "Бэкенд не запустился!"
    pm2 status
    exit 1
fi

# Проверяем доступность сайта
if curl -s -I "https://$DOMAIN" | grep -q "200 OK"; then
    print_status "Сайт доступен и работает"
else
    print_warning "Сайт может быть недоступен - проверьте вручную"
fi

print_status "✨ Развертывание завершено успешно!"
print_info "🌐 Сайт: https://$DOMAIN"
print_info "📁 Бэкап: $BACKUP_DIR"
print_info "📊 Статус PM2: pm2 status"
print_info "📋 Логи: pm2 logs challengearsenbot-api"

echo ""