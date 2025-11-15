-- Таблица для отслеживания отправленных сообщений модерации
CREATE TABLE IF NOT EXISTS moderation_messages (
    id SERIAL PRIMARY KEY,
    violation_id INTEGER NOT NULL,
    admin_telegram_id BIGINT NOT NULL,
    message_id INTEGER NOT NULL,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_updated BOOLEAN DEFAULT FALSE,
    
    CONSTRAINT fk_moderation_messages_violation 
        FOREIGN KEY (violation_id) REFERENCES moderation_violations(id) ON DELETE CASCADE,
    
    UNIQUE(violation_id, admin_telegram_id)
);

CREATE INDEX IF NOT EXISTS idx_moderation_messages_violation_id ON moderation_messages(violation_id);
CREATE INDEX IF NOT EXISTS idx_moderation_messages_admin_id ON moderation_messages(admin_telegram_id);

-- Комментарии для понимания структуры
COMMENT ON TABLE moderation_messages IS 'Отслеживание отправленных сообщений модерации для точного обновления';
COMMENT ON COLUMN moderation_messages.violation_id IS 'ID нарушения из moderation_violations';
COMMENT ON COLUMN moderation_messages.admin_telegram_id IS 'Telegram ID админа, которому отправлено сообщение';
COMMENT ON COLUMN moderation_messages.message_id IS 'ID сообщения в Telegram для редактирования';
COMMENT ON COLUMN moderation_messages.is_updated IS 'Флаг - было ли сообщение обновлено после действия';