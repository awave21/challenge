-- Добавляем поля для реальных действий в Telegram
-- Выполнить: psql -d challengearsenbot -f add-telegram-fields-to-violations.sql

-- Добавляем поля chat_id и message_id в таблицу moderation_violations
ALTER TABLE moderation_violations 
ADD COLUMN IF NOT EXISTS chat_id BIGINT,
ADD COLUMN IF NOT EXISTS message_id INTEGER,
ADD COLUMN IF NOT EXISTS admin_action VARCHAR(50),
ADD COLUMN IF NOT EXISTS admin_action_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS mute_duration_minutes INTEGER,
ADD COLUMN IF NOT EXISTS recommended_action VARCHAR(50);

-- Добавляем индексы для производительности
CREATE INDEX IF NOT EXISTS idx_moderation_violations_chat_id ON moderation_violations(chat_id);
CREATE INDEX IF NOT EXISTS idx_moderation_violations_message_id ON moderation_violations(message_id);
CREATE INDEX IF NOT EXISTS idx_moderation_violations_admin_action ON moderation_violations(admin_action);

-- Комментарии
COMMENT ON COLUMN moderation_violations.chat_id IS 'ID чата Telegram для выполнения действий';
COMMENT ON COLUMN moderation_violations.message_id IS 'ID сообщения Telegram для удаления';
COMMENT ON COLUMN moderation_violations.admin_action IS 'Действие админа: approved, rejected, muted, banned, whitelisted';
COMMENT ON COLUMN moderation_violations.admin_action_at IS 'Время выполнения действия админом';
COMMENT ON COLUMN moderation_violations.mute_duration_minutes IS 'Длительность мута в минутах';
COMMENT ON COLUMN moderation_violations.recommended_action IS 'Рекомендуемое действие системы';