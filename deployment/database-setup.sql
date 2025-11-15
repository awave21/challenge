-- Database Setup Script для нового сервера
-- Создает базу данных и пользователя для ChallengeArsenBot
-- 
-- Использование:
-- 1. Войдите в PostgreSQL как суперпользователь: sudo -u postgres psql
-- 2. Выполните этот скрипт: \i /path/to/database-setup.sql
-- 3. Или выполните команды по одной

-- Создание пользователя базы данных (замените YOUR_USER и YOUR_PASSWORD)
CREATE USER YOUR_USER WITH PASSWORD 'YOUR_STRONG_PASSWORD';

-- Создание базы данных
CREATE DATABASE challengearsenbot OWNER YOUR_USER;

-- Предоставление прав пользователю
GRANT ALL PRIVILEGES ON DATABASE challengearsenbot TO YOUR_USER;

-- Подключение к новой базе данных
\c challengearsenbot;

-- Предоставление прав на схему public
GRANT ALL ON SCHEMA public TO YOUR_USER;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO YOUR_USER;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO YOUR_USER;

-- Установка прав по умолчанию для будущих объектов
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO YOUR_USER;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO YOUR_USER;

-- Информация о созданной базе данных
SELECT 'База данных challengearsenbot создана успешно!' as status;
SELECT 'Пользователь: YOUR_USER' as user_info;
SELECT 'Следующий шаг: запустите миграции из основного проекта' as next_step;

-- ВАЖНО: После создания базы данных выполните:
-- 1. Скопируйте файл schema.sql из основного проекта
-- 2. Выполните: psql -U YOUR_USER -d challengearsenbot -f schema.sql
-- 3. Выполните все миграции из папки проекта