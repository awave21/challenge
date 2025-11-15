#!/bin/bash

# Nginx Proxy Manager Management Script
# Скрипт для управления Nginx Proxy Manager

set -e

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Функция для вывода сообщений
print_message() {
    echo -e "${GREEN}[NPM]${NC} $1"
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

# Проверка наличия Docker и Docker Compose
check_requirements() {
    if ! command -v docker &> /dev/null; then
        print_error "Docker не установлен. Установите Docker и повторите попытку."
        exit 1
    fi

    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose не установлен. Установите Docker Compose и повторите попытку."
        exit 1
    fi

    print_message "Все требования выполнены."
}

# Проверка наличия необходимых файлов
check_files() {
    if [[ ! -f "docker-compose.yml" ]]; then
        print_error "Файл docker-compose.yml не найден!"
        exit 1
    fi

    if [[ ! -f ".env" ]]; then
        print_warning "Файл .env не найден. Будут использованы значения по умолчанию."
    fi

    print_message "Все необходимые файлы найдены."
}

# Создание необходимых директорий
create_directories() {
    print_message "Создание необходимых директорий..."
    mkdir -p data letsencrypt postgres
    print_message "Директории созданы."
}

# Запуск контейнеров
start_containers() {
    print_message "Настройка прав доступа..."
    # Сначала запускаем контейнер для настройки прав доступа
    docker-compose up permissions-init
    
    print_message "Запуск Nginx Proxy Manager..."
    docker-compose up -d nginx-proxy-manager db
    
    print_message "Ожидание запуска контейнеров..."
    sleep 15
    
    # Проверка статуса контейнеров
    if docker-compose ps | grep -q "Up"; then
        print_message "Nginx Proxy Manager успешно запущен!"
        print_info "Веб-интерфейс доступен по адресу: http://localhost:81"
        print_info "PostgreSQL доступен на порту: 5432"
        print_info "Данные для входа по умолчанию:"
        print_info "  Email: admin@example.com"
        print_info "  Password: changeme"
        print_warning "ОБЯЗАТЕЛЬНО измените пароль после первого входа!"
        
        # Показываем информацию о правах доступа
        if [[ -n "${USER_ID:-}" ]] && [[ -n "${GROUP_ID:-}" ]]; then
            print_info "Права доступа настроены для пользователя: ${USER_ID}:${GROUP_ID}"
        fi
    else
        print_error "Ошибка при запуске контейнеров. Проверьте логи."
        docker-compose logs
    fi
}

# Остановка контейнеров
stop_containers() {
    print_message "Остановка Nginx Proxy Manager..."
    docker-compose down
    print_message "Контейнеры остановлены."
}

# Перезапуск контейнеров
restart_containers() {
    print_message "Перезапуск Nginx Proxy Manager..."
    docker-compose restart
    print_message "Контейнеры перезапущены."
}

# Просмотр статуса
show_status() {
    print_message "Статус контейнеров:"
    docker-compose ps
    
    print_info "\nИспользование портов:"
    netstat -tlnp 2>/dev/null | grep -E ':(80|443|81)' || print_warning "Команда netstat недоступна"
}

# Просмотр логов
show_logs() {
    print_message "Логи Nginx Proxy Manager:"
    docker-compose logs -f --tail=50 nginx-proxy-manager
}

# Обновление образов
update_images() {
    print_message "Обновление Docker образов..."
    docker-compose pull
    print_message "Перезапуск с новыми образами..."
    docker-compose up -d
    print_message "Обновление завершено."
}

# Резервное копирование
backup_data() {
    BACKUP_NAME="npm-backup-$(date +%Y%m%d-%H%M%S).tar.gz"
    print_message "Создание резервной копии: $BACKUP_NAME"
    
    if [[ -d "data" ]] || [[ -d "postgres" ]] || [[ -d "letsencrypt" ]]; then
        tar -czf "$BACKUP_NAME" data/ postgres/ letsencrypt/ 2>/dev/null || true
        print_message "Резервная копия создана: $BACKUP_NAME"
    else
        print_warning "Нет данных для резервного копирования."
    fi
}

# Очистка данных
clean_data() {
    print_warning "ВНИМАНИЕ: Это действие удалит ВСЕ данные Nginx Proxy Manager!"
    read -p "Вы уверены? (yes/no): " -r
    if [[ $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
        print_message "Остановка контейнеров..."
        docker-compose down -v
        print_message "Удаление данных..."
        rm -rf data/ postgres/ letsencrypt/
        print_message "Данные удалены."
    else
        print_message "Операция отменена."
    fi
}

# Показать помощь
show_help() {
    echo -e "${BLUE}Nginx Proxy Manager Management Script${NC}"
    echo ""
    echo "Использование: $0 [команда]"
    echo ""
    echo "Доступные команды:"
    echo "  start     - Запустить Nginx Proxy Manager"
    echo "  stop      - Остановить Nginx Proxy Manager"
    echo "  restart   - Перезапустить Nginx Proxy Manager"
    echo "  status    - Показать статус контейнеров"
    echo "  logs      - Показать логи"
    echo "  update    - Обновить Docker образы"
    echo "  backup    - Создать резервную копию данных"
    echo "  clean     - Удалить все данные (ОСТОРОЖНО!)"
    echo "  help      - Показать эту справку"
    echo ""
    echo "Примеры:"
    echo "  $0 start"
    echo "  $0 logs"
    echo "  $0 backup"
}

# Основная логика
main() {
    case "${1:-help}" in
        "start")
            check_requirements
            check_files
            create_directories
            start_containers
            ;;
        "stop")
            stop_containers
            ;;
        "restart")
            restart_containers
            ;;
        "status")
            show_status
            ;;
        "logs")
            show_logs
            ;;
        "update")
            check_requirements
            update_images
            ;;
        "backup")
            backup_data
            ;;
        "clean")
            clean_data
            ;;
        "help"|*)
            show_help
            ;;
    esac
}

# Запуск основной функции
main "$@"