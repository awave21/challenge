-- PostgreSQL schema for ChallengeArsenBot
-- This should be executed on the PostgreSQL server, not in the frontend

-- КРИТИЧЕСКАЯ ПРОБЛЕМА УСТРАНЕНА!
-- Эти DROP команды уничтожали все данные при каждом деплое
--
-- ОТКЛЮЧЕНО ДЛЯ БЕЗОПАСНОСТИ:
-- DROP TABLE IF EXISTS submissions CASCADE;
-- DROP TABLE IF EXISTS banned_words CASCADE;
-- DROP TABLE IF EXISTS admin_settings CASCADE;
-- DROP TABLE IF EXISTS challenges CASCADE;
-- DROP TABLE IF EXISTS users CASCADE;
--
-- ИСПОЛЬЗУЙТЕ ВМЕСТО ЭТОГО: node migrate.js

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    telegram_id BIGINT UNIQUE NOT NULL,
    username VARCHAR(255),
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    points INTEGER DEFAULT 0 NOT NULL,
    is_blocked BOOLEAN DEFAULT FALSE NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_activity TIMESTAMP WITH TIME ZONE
);

-- Challenges table
CREATE TABLE challenges (
    id SERIAL PRIMARY KEY,
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    hashtag VARCHAR(100) NOT NULL,
    points INTEGER DEFAULT 10 NOT NULL,
    date DATE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Submissions table
CREATE TABLE submissions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    challenge_id INTEGER NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
    message_text TEXT NOT NULL,
    hashtags TEXT NOT NULL,
    points_awarded INTEGER DEFAULT 0 NOT NULL,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Banned words table
CREATE TABLE banned_words (
    id SERIAL PRIMARY KEY,
    word VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Admin settings table
CREATE TABLE admin_settings (
    id SERIAL PRIMARY KEY,
    key VARCHAR(255) UNIQUE NOT NULL,
    value TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Indexes for performance
CREATE INDEX idx_users_telegram_id ON users(telegram_id);
CREATE INDEX idx_users_points ON users(points DESC);
CREATE INDEX idx_users_is_blocked ON users(is_blocked);
CREATE INDEX idx_challenges_date ON challenges(date);
CREATE INDEX idx_challenges_is_active ON challenges(is_active);
CREATE INDEX idx_submissions_user_id ON submissions(user_id);
CREATE INDEX idx_submissions_challenge_id ON submissions(challenge_id);
CREATE INDEX idx_submissions_submitted_at ON submissions(submitted_at);
CREATE INDEX idx_banned_words_is_active ON banned_words(is_active);
CREATE INDEX idx_banned_words_word ON banned_words(word);

-- Constraints
ALTER TABLE users ADD CONSTRAINT chk_users_points_non_negative CHECK (points >= 0);
ALTER TABLE challenges ADD CONSTRAINT chk_challenges_points_positive CHECK (points > 0);
ALTER TABLE submissions ADD CONSTRAINT chk_submissions_points_non_negative CHECK (points_awarded >= 0);

-- Comments for documentation
COMMENT ON TABLE users IS 'Telegram bot users';
COMMENT ON TABLE challenges IS 'Daily challenges for users';
COMMENT ON TABLE submissions IS 'User submissions for challenges';
COMMENT ON TABLE banned_words IS 'Words that are not allowed in submissions';
COMMENT ON TABLE admin_settings IS 'Configuration settings for the bot';

COMMENT ON COLUMN users.telegram_id IS 'Unique Telegram user ID';
COMMENT ON COLUMN users.points IS 'Total points earned by user';
COMMENT ON COLUMN users.is_blocked IS 'Whether user is blocked from participating';
COMMENT ON COLUMN challenges.hashtag IS 'Required hashtag for challenge submissions';
COMMENT ON COLUMN challenges.date IS 'Date when challenge is active';
COMMENT ON COLUMN submissions.hashtags IS 'Hashtags found in the submission';
COMMENT ON COLUMN submissions.points_awarded IS 'Points awarded for this submission';