#!/bin/bash

# Скрипт для настройки dev пользователя и правильных прав доступа
# Script for setting up dev user and proper permissions

set -e

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Функции для вывода сообщений
print_message() {
    echo -e "${GREEN}[SETUP]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

# Проверка, что скрипт запущен от root
check_root() {
    if [[ $EUID -ne 0 ]]; then
        print_error "Этот скрипт должен быть запущен от root для создания пользователя"
        print_info "Используйте: sudo $0"
        exit 1
    fi
}

# Создание dev пользователя
create_dev_user() {
    local username="dev"
    local home_dir="/home/$username"
    
    print_message "Создание пользователя $username..."
    
    # Проверяем, существует ли пользователь
    if id "$username" &>/dev/null; then
        print_warning "Пользователь $username уже существует"
    else
        # Создаем пользователя с домашней директорией
        useradd -m -s /bin/bash "$username"
        print_message "Пользователь $username создан"
    fi
    
    # Добавляем пользователя в группу docker
    if getent group docker > /dev/null 2>&1; then
        usermod -aG docker "$username"
        print_message "Пользователь $username добавлен в группу docker"
    else
        print_warning "Группа docker не найдена. Установите Docker сначала."
    fi
    
    # Добавляем пользователя в группу sudo
    usermod -aG sudo "$username"
    print_message "Пользователь $username добавлен в группу sudo"
    
    # Устанавливаем пароль (опционально)
    print_info "Установите пароль для пользователя $username:"
    passwd "$username"
}

# Настройка прав доступа к проекту
setup_project_permissions() {
    local username="dev"
    local project_dir="/home/$username/ChallengeArsenBot"
    
    print_message "Настройка прав доступа к проекту..."
    
    # Создаем директорию проекта в домашней папке dev пользователя
    if [[ ! -d "$project_dir" ]]; then
        mkdir -p "$project_dir"
        print_message "Создана директория проекта: $project_dir"
    fi
    
    # Копируем файлы проекта
    print_message "Копирование файлов проекта..."
    cp -r /root/ChallengeArsenBot/* "$project_dir/" 2>/dev/null || true
    cp -r /root/ChallengeArsenBot/.* "$project_dir/" 2>/dev/null || true
    
    # Устанавливаем правильного владельца
    chown -R "$username:$username" "$project_dir"
    
    # Устанавливаем правильные права доступа
    find "$project_dir" -type d -exec chmod 755 {} \;
    find "$project_dir" -type f -exec chmod 644 {} \;
    
    # Делаем скрипты исполняемыми
    chmod +x "$project_dir"/*.sh 2>/dev/null || true
    
    print_message "Права доступа настроены для $project_dir"
}

# Создание .env файла с правильными UID/GID
create_env_with_ids() {
    local username="dev"
    local project_dir="/home/$username/ChallengeArsenBot"
    local uid=$(id -u "$username")
    local gid=$(id -g "$username")
    
    print_message "Обновление .env файла с UID/GID пользователя $username..."
    
    # Добавляем UID/GID в .env файл
    cat >> "$project_dir/.env" << EOF

# User and Group IDs for proper permissions
USER_ID=$uid
GROUP_ID=$gid
EOF
    
    print_message "UID ($uid) и GID ($gid) добавлены в .env файл"
}

# Создание sudoers правила для dev пользователя
setup_sudoers() {
    local username="dev"
    local sudoers_file="/etc/sudoers.d/$username"
    
    print_message "Настройка sudo прав для $username..."
    
    # Создаем файл sudoers для dev пользователя
    cat > "$sudoers_file" << EOF
# Allow dev user to run Docker commands without password
$username ALL=(ALL) NOPASSWD: /usr/bin/docker, /usr/bin/docker-compose, /usr/local/bin/docker-compose
# Allow dev user to manage systemd services
$username ALL=(ALL) NOPASSWD: /bin/systemctl
EOF
    
    # Устанавливаем правильные права доступа
    chmod 440 "$sudoers_file"
    
    print_message "Sudo права настроены для $username"
}

# Создание алиасов и настройка окружения
setup_dev_environment() {
    local username="dev"
    local home_dir="/home/$username"
    local bashrc="$home_dir/.bashrc"
    
    print_message "Настройка окружения разработки..."
    
    # Добавляем алиасы в .bashrc
    cat >> "$bashrc" << 'EOF'

# Nginx Proxy Manager aliases
alias npm-start='cd ~/ChallengeArsenBot && ./npm-manager.sh start'
alias npm-stop='cd ~/ChallengeArsenBot && ./npm-manager.sh stop'
alias npm-status='cd ~/ChallengeArsenBot && ./npm-manager.sh status'
alias npm-logs='cd ~/ChallengeArsenBot && ./npm-manager.sh logs'
alias npm-backup='cd ~/ChallengeArsenBot && ./npm-manager.sh backup'

# Project aliases
alias cdp='cd ~/ChallengeArsenBot'
alias ll='ls -alF'
alias la='ls -A'
alias l='ls -CF'

# Docker aliases
alias dps='docker ps'
alias dpa='docker ps -a'
alias di='docker images'
alias dc='docker-compose'
alias dcu='docker-compose up -d'
alias dcd='docker-compose down'
alias dcl='docker-compose logs -f'

# Git aliases (if needed)
alias gs='git status'
alias ga='git add'
alias gc='git commit'
alias gp='git push'
alias gl='git log --oneline'

echo "🚀 Dev environment loaded! Use 'cdp' to go to project directory."
EOF
    
    # Устанавливаем правильного владельца
    chown "$username:$username" "$bashrc"
    
    print_message "Окружение разработки настроено"
}

# Показать инструкции по переключению
show_switch_instructions() {
    local username="dev"
    
    print_info "Настройка завершена! Для переключения на dev пользователя:"
    echo ""
    echo -e "${BLUE}# Переключение на dev пользователя:${NC}"
    echo "su - $username"
    echo ""
    echo -e "${BLUE}# Или через SSH (если настроен):${NC}"
    echo "ssh $username@localhost"
    echo ""
    echo -e "${BLUE}# Переход в проект:${NC}"
    echo "cdp  # или cd ~/ChallengeArsenBot"
    echo ""
    echo -e "${BLUE}# Запуск Nginx Proxy Manager:${NC}"
    echo "npm-start"
    echo ""
    echo -e "${BLUE}# Доступные алиасы:${NC}"
    echo "npm-start, npm-stop, npm-status, npm-logs, npm-backup"
    echo "dps, dpa, dc, dcu, dcd, dcl"
    echo "cdp, gs, ga, gc, gp, gl"
}

# Основная функция
main() {
    print_message "Начало настройки dev пользователя..."
    
    check_root
    create_dev_user
    setup_project_permissions
    create_env_with_ids
    setup_sudoers
    setup_dev_environment
    
    print_message "Настройка dev пользователя завершена!"
    show_switch_instructions
}

# Запуск основной функции
main "$@"