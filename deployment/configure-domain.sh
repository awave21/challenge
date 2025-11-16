#!/bin/bash

# Скрипт автоматической настройки домена
# Usage: ./configure-domain.sh [domain] [user]

set -e

# Цвета для вывода
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

if [ $# -lt 2 ]; then
    print_error "Usage: ./configure-domain.sh [domain] [user]"
    print_error "Example: ./configure-domain.sh mybot.example.com botuser"
    exit 1
fi

DOMAIN=$1
USER=$2
PROJECT_DIR="/home/$USER/ChallengeArsenBot"

print_status "🌐 Настройка домена: $DOMAIN"

# Проверка что проект существует
if [ ! -d "$PROJECT_DIR" ]; then
    print_error "Директория проекта не найдена: $PROJECT_DIR"
    print_error "Сначала клонируйте репозиторий и запустите server-setup.sh"
    exit 1
fi

# Создание конфигурации Nginx из шаблона
print_status "Создание конфигурации Nginx..."
cp "$PROJECT_DIR/deployment/nginx-template.conf" "/etc/nginx/sites-available/$DOMAIN"

# Замена заглушек на реальный домен
sed -i "s/YOUR_DOMAIN_HERE/$DOMAIN/g" "/etc/nginx/sites-available/$DOMAIN"

# Активация сайта
ln -sf "/etc/nginx/sites-available/$DOMAIN" "/etc/nginx/sites-enabled/"

# Удаление дефолтного сайта если существует
if [ -f "/etc/nginx/sites-enabled/default" ]; then
    rm "/etc/nginx/sites-enabled/default"
fi

# Проверка конфигурации Nginx
print_status "Проверка конфигурации Nginx..."
nginx -t

# Перезагрузка Nginx
print_status "Перезагрузка Nginx..."
systemctl reload nginx

# Получение SSL сертификата
print_status "Получение SSL сертификата..."
certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --email admin@$DOMAIN

# Настройка автообновления сертификатов
print_status "Настройка автообновления SSL сертификатов..."
systemctl enable certbot.timer
systemctl start certbot.timer

print_status "✨ Домен $DOMAIN успешно настроен!"
print_status "🔒 SSL сертификат установлен"
print_status "🌐 Сайт доступен по адресу: https://$DOMAIN"

echo ""
print_warning "Следующие шаги:"
echo "1. Убедитесь что DNS записи указывают на этот сервер"
echo "2. Настройте переменные окружения в .env файле"
echo "3. Запустите приложение через PM2"
echo "4. Настройте Git hooks для автоматического развертывания"