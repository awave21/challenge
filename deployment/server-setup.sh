#!/bin/bash

# ChallengeArsenBot Server Setup Script
# Настраивает новый Ubuntu/Debian сервер для развертывания проекта
# Usage: sudo ./server-setup.sh [domain] [user]

set -e

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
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

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# Проверка аргументов
if [ $# -lt 2 ]; then
    print_error "Usage: sudo ./server-setup.sh [domain] [user]"
    print_info "Example: sudo ./server-setup.sh mybot.example.com botuser"
    exit 1
fi

DOMAIN=$1
USER=$2
PROJECT_DIR="/home/$USER/ChallengeArsenBot"

print_info "🚀 Настройка сервера для домена: $DOMAIN"
print_info "👤 Пользователь: $USER"
print_info "📁 Директория проекта: $PROJECT_DIR"

# Обновление системы
print_status "Обновление системы..."
apt update && apt upgrade -y

# Установка базовых пакетов
print_status "Установка базовых пакетов..."
apt install -y curl wget git nginx postgresql postgresql-contrib ufw fail2ban htop

# Создание пользователя если не существует
if ! id "$USER" &>/dev/null; then
    print_status "Создание пользователя $USER..."
    useradd -m -s /bin/bash "$USER"
    usermod -aG sudo "$USER"
    print_warning "Не забудьте установить пароль для пользователя: passwd $USER"
fi

# Установка Node.js 20.x
print_status "Установка Node.js 20.x..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Установка PM2 глобально
print_status "Установка PM2..."
npm install -g pm2

# Настройка PostgreSQL
print_status "Настройка PostgreSQL..."
sudo -u postgres createuser --interactive --pwprompt "$USER" || print_warning "Пользователь PostgreSQL уже существует"
sudo -u postgres createdb challengearsenbot -O "$USER" || print_warning "База данных уже существует"

# Настройка Nginx
print_status "Настройка Nginx..."
systemctl enable nginx
systemctl start nginx

# Создание директории для веб-файлов
mkdir -p /var/www/html
chown -R www-data:www-data /var/www/html

# Настройка UFW (firewall)
print_status "Настройка firewall..."
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

# Настройка fail2ban
print_status "Настройка fail2ban..."
systemctl enable fail2ban
systemctl start fail2ban

# Создание директории проекта
print_status "Создание директории проекта..."
mkdir -p "$PROJECT_DIR"
chown -R "$USER:$USER" "$PROJECT_DIR"

# Создание директории для логов
mkdir -p "$PROJECT_DIR/logs"
chown -R "$USER:$USER" "$PROJECT_DIR/logs"

# Установка Let's Encrypt
print_status "Установка Certbot для SSL..."
apt install -y certbot python3-certbot-nginx

print_status "✨ Базовая настройка сервера завершена!"
print_info "Следующие шаги:"
print_info "1. Установите пароль для пользователя: passwd $USER"
print_info "2. Настройте SSH ключи для пользователя $USER"
print_info "3. Клонируйте Git репозиторий в $PROJECT_DIR"
print_info "4. Настройте переменные окружения (.env файл)"
print_info "5. Запустите SSL сертификат: certbot --nginx -d $DOMAIN"
print_info "6. Настройте Git hooks для автоматического развертывания"

echo ""
print_warning "ВАЖНО: Сохраните эту информацию:"
print_info "Домен: $DOMAIN"
print_info "Пользователь: $USER"
print_info "Директория проекта: $PROJECT_DIR"
print_info "База данных: challengearsenbot"