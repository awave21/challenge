-- Создание таблицы для хранения активности пользователей Telegram
-- до их первого входа в приложение

CREATE TABLE IF NOT EXISTS telegram_users (
    id SERIAL PRIMARY KEY,
    telegram_id BIGINT UNIQUE NOT NULL,
    username VARCHAR(255),
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    total_points INTEGER DEFAULT 0,
    message_count INTEGER DEFAULT 0,
    first_seen_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_migrated_to_users BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Создание индексов для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_telegram_users_telegram_id ON telegram_users(telegram_id);
CREATE INDEX IF NOT EXISTS idx_telegram_users_migrated ON telegram_users(is_migrated_to_users);

-- Таблица для хранения заявок от пользователей Telegram до миграции
CREATE TABLE IF NOT EXISTS telegram_submissions (
    id SERIAL PRIMARY KEY,
    telegram_user_id INTEGER REFERENCES telegram_users(id) ON DELETE CASCADE,
    challenge_id INTEGER REFERENCES challenges(id) ON DELETE CASCADE,
    message_text TEXT,
    hashtags TEXT,
    points_awarded INTEGER DEFAULT 0,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_migrated_to_submissions BOOLEAN DEFAULT FALSE
);

-- Индексы для telegram_submissions
CREATE INDEX IF NOT EXISTS idx_telegram_submissions_user ON telegram_submissions(telegram_user_id);
CREATE INDEX IF NOT EXISTS idx_telegram_submissions_challenge ON telegram_submissions(challenge_id);
CREATE INDEX IF NOT EXISTS idx_telegram_submissions_migrated ON telegram_submissions(is_migrated_to_submissions);