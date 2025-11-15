-- Миграция для расширенной системы модерации Telegram бота
-- Выполнить: psql -d challengearsenbot -f moderation-system-migration.sql

-- Таблица белого списка пользователей для рекламы
CREATE TABLE IF NOT EXISTS moderation_whitelist (
    id SERIAL PRIMARY KEY,
    telegram_id BIGINT NOT NULL,
    username VARCHAR(255),
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    reason TEXT,
    added_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Таблица истории нарушений
CREATE TABLE IF NOT EXISTS moderation_violations (
    id SERIAL PRIMARY KEY,
    telegram_id BIGINT NOT NULL,
    username VARCHAR(255),
    violation_type VARCHAR(50) NOT NULL, -- 'spam', 'advertisement', 'banned_word', 'flood'
    message_text TEXT,
    detected_patterns TEXT[], -- массив найденных паттернов
    severity INTEGER DEFAULT 1 NOT NULL, -- 1-низкая, 2-средняя, 3-высокая
    action_taken VARCHAR(50), -- 'warning', 'mute', 'kick', 'ban', 'none'
    admin_notified BOOLEAN DEFAULT FALSE,
    auto_action BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Таблица паттернов для детекции спама
CREATE TABLE IF NOT EXISTS spam_patterns (
    id SERIAL PRIMARY KEY,
    pattern_type VARCHAR(50) NOT NULL, -- 'url', 'keyword', 'regex', 'phone', 'email'
    pattern_value TEXT NOT NULL,
    description TEXT,
    severity INTEGER DEFAULT 1 NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Таблица настроек модерации
CREATE TABLE IF NOT EXISTS moderation_settings (
    id SERIAL PRIMARY KEY,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    setting_type VARCHAR(20) DEFAULT 'string' NOT NULL, -- 'string', 'number', 'boolean', 'json'
    description TEXT,
    updated_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Таблица очереди сообщений на проверку
CREATE TABLE IF NOT EXISTS moderation_queue (
    id SERIAL PRIMARY KEY,
    telegram_id BIGINT NOT NULL,
    username VARCHAR(255),
    message_id INTEGER,
    chat_id BIGINT,
    message_text TEXT NOT NULL,
    detected_issues TEXT[], -- массив обнаруженных проблем
    priority INTEGER DEFAULT 1 NOT NULL, -- 1-низкий, 2-средний, 3-высокий
    status VARCHAR(20) DEFAULT 'pending' NOT NULL, -- 'pending', 'approved', 'rejected', 'auto_handled'
    reviewed_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    admin_action VARCHAR(50), -- действие админа
    admin_comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    reviewed_at TIMESTAMP WITH TIME ZONE
);

-- Индексы для производительности
CREATE INDEX IF NOT EXISTS idx_moderation_whitelist_telegram_id ON moderation_whitelist(telegram_id);
CREATE INDEX IF NOT EXISTS idx_moderation_whitelist_active ON moderation_whitelist(is_active);
CREATE INDEX IF NOT EXISTS idx_moderation_violations_telegram_id ON moderation_violations(telegram_id);
CREATE INDEX IF NOT EXISTS idx_moderation_violations_type ON moderation_violations(violation_type);
CREATE INDEX IF NOT EXISTS idx_moderation_violations_created_at ON moderation_violations(created_at);
CREATE INDEX IF NOT EXISTS idx_spam_patterns_type ON spam_patterns(pattern_type);
CREATE INDEX IF NOT EXISTS idx_spam_patterns_active ON spam_patterns(is_active);
CREATE INDEX IF NOT EXISTS idx_moderation_queue_status ON moderation_queue(status);
CREATE INDEX IF NOT EXISTS idx_moderation_queue_priority ON moderation_queue(priority);
CREATE INDEX IF NOT EXISTS idx_moderation_queue_created_at ON moderation_queue(created_at);

-- Ограничения
ALTER TABLE moderation_violations ADD CONSTRAINT chk_violation_severity CHECK (severity BETWEEN 1 AND 3);
ALTER TABLE spam_patterns ADD CONSTRAINT chk_pattern_severity CHECK (severity BETWEEN 1 AND 3);
ALTER TABLE moderation_queue ADD CONSTRAINT chk_queue_priority CHECK (priority BETWEEN 1 AND 3);

-- Комментарии для документации
COMMENT ON TABLE moderation_whitelist IS 'Белый список пользователей, которым разрешена реклама';
COMMENT ON TABLE moderation_violations IS 'История нарушений пользователей';
COMMENT ON TABLE spam_patterns IS 'Паттерны для автоматической детекции спама и рекламы';
COMMENT ON TABLE moderation_settings IS 'Настройки системы модерации';
COMMENT ON TABLE moderation_queue IS 'Очередь сообщений на ручную проверку модератором';

COMMENT ON COLUMN moderation_violations.severity IS '1-низкая, 2-средняя, 3-высокая';
COMMENT ON COLUMN moderation_violations.action_taken IS 'Действие: warning, mute, kick, ban, none';
COMMENT ON COLUMN spam_patterns.pattern_type IS 'Тип паттерна: url, keyword, regex, phone, email';
COMMENT ON COLUMN moderation_queue.priority IS '1-низкий, 2-средний, 3-высокий приоритет';
COMMENT ON COLUMN moderation_queue.status IS 'Статус: pending, approved, rejected, auto_handled';

-- Вставляем базовые настройки модерации
INSERT INTO moderation_settings (setting_key, setting_value, setting_type, description) VALUES
('auto_moderation_enabled', 'true', 'boolean', 'Включить автоматическую модерацию'),
('spam_detection_enabled', 'true', 'boolean', 'Включить детекцию спама'),
('admin_notification_enabled', 'true', 'boolean', 'Уведомлять админа о подозрительных сообщениях'),
('auto_mute_threshold', '3', 'number', 'Количество нарушений для автоматического мута'),
('mute_duration_minutes', '60', 'number', 'Длительность мута в минутах'),
('whitelist_bypass_all', 'true', 'boolean', 'Пользователи из белого списка обходят все проверки'),
('max_violations_per_hour', '5', 'number', 'Максимум нарушений в час от одного пользователя'),
('admin_telegram_id', '', 'string', 'Telegram ID администратора для уведомлений')
ON CONFLICT (setting_key) DO NOTHING;

-- Вставляем базовые паттерны спама
INSERT INTO spam_patterns (pattern_type, pattern_value, description, severity) VALUES
('url', 'http[s]?://(?:[a-zA-Z]|[0-9]|[$-_@.&+]|[!*\\(\\),]|(?:%[0-9a-fA-F][0-9a-fA-F]))+', 'Детекция URL ссылок', 2),
('keyword', 'реклама|продам|куплю|скидка|акция|промокод', 'Рекламные ключевые слова', 1),
('phone', '\\+?[0-9]{10,15}', 'Номера телефонов', 2),
('email', '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', 'Email адреса', 2),
('keyword', 'заработок|доход|инвестиции|криптовалюта|биткоин', 'Финансовые схемы', 3)
ON CONFLICT DO NOTHING;

-- Функция для обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Триггеры для автоматического обновления updated_at
CREATE TRIGGER update_moderation_whitelist_updated_at BEFORE UPDATE ON moderation_whitelist FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_spam_patterns_updated_at BEFORE UPDATE ON spam_patterns FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_moderation_settings_updated_at BEFORE UPDATE ON moderation_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Создаем представление для статистики модерации
CREATE OR REPLACE VIEW moderation_stats AS
SELECT
    (SELECT COUNT(*) FROM moderation_whitelist WHERE is_active = true) as whitelist_count,
    (SELECT COUNT(*) FROM moderation_violations WHERE created_at >= CURRENT_DATE) as violations_today,
    (SELECT COUNT(*) FROM moderation_violations WHERE created_at >= CURRENT_DATE - INTERVAL '7 days') as violations_week,
    (SELECT COUNT(*) FROM spam_patterns WHERE is_active = true) as active_patterns,
    (SELECT COUNT(*) FROM moderation_queue WHERE status = 'pending') as pending_reviews,
    (SELECT COUNT(DISTINCT telegram_id) FROM moderation_violations WHERE created_at >= CURRENT_DATE) as unique_violators_today;

COMMENT ON VIEW moderation_stats IS 'Статистика системы модерации';