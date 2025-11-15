-- Добавляем колонки для отслеживания автоматических действий
ALTER TABLE moderation_violations 
ADD COLUMN IF NOT EXISTS auto_actions_taken JSONB,
ADD COLUMN IF NOT EXISTS auto_action_at TIMESTAMP;

-- Добавляем индекс для быстрого поиска по времени автоматических действий
CREATE INDEX IF NOT EXISTS idx_moderation_violations_auto_action_at 
ON moderation_violations(auto_action_at) WHERE auto_action_at IS NOT NULL;

-- Добавляем комментарии для документации
COMMENT ON COLUMN moderation_violations.auto_actions_taken IS 'JSON с информацией о выполненных автоматических действиях (удаление, блокировка, предупреждение)';
COMMENT ON COLUMN moderation_violations.auto_action_at IS 'Время выполнения автоматических действий';