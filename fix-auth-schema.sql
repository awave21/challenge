-- Исправление схемы авторизации
-- Добавляем недостающую колонку email в таблицу users

BEGIN;

-- Добавляем колонку email если её нет
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'email'
    ) THEN
        ALTER TABLE users ADD COLUMN email VARCHAR(255);
        COMMENT ON COLUMN users.email IS 'Email пользователя (опционально)';
    END IF;
END $$;

-- Создаем индекс для email если его нет
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE tablename = 'users' AND indexname = 'idx_users_email'
    ) THEN
        CREATE INDEX idx_users_email ON users(email) WHERE email IS NOT NULL;
    END IF;
END $$;

COMMIT;