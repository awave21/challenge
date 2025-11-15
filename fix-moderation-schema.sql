-- Добавляем недостающие поля в moderation_violations
ALTER TABLE moderation_violations 
ADD COLUMN IF NOT EXISTS admin_action VARCHAR(50),
ADD COLUMN IF NOT EXISTS admin_action_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS mute_duration_minutes INTEGER;

-- Добавляем поле violation_id в moderation_queue для связи с moderation_violations
ALTER TABLE moderation_queue 
ADD COLUMN IF NOT EXISTS violation_id INTEGER REFERENCES moderation_violations(id);

-- Добавляем поля processed_by и processed_at в moderation_queue (используются в callback handler)
ALTER TABLE moderation_queue 
ADD COLUMN IF NOT EXISTS processed_by VARCHAR(255),
ADD COLUMN IF NOT EXISTS processed_at TIMESTAMP WITH TIME ZONE;

-- Создаем индексы для оптимизации запросов
CREATE INDEX IF NOT EXISTS idx_moderation_queue_violation_id ON moderation_queue(violation_id);
CREATE INDEX IF NOT EXISTS idx_moderation_violations_admin_action ON moderation_violations(admin_action);
CREATE INDEX IF NOT EXISTS idx_moderation_queue_status ON moderation_queue(status);

-- Обновляем существующие записи (если есть)
UPDATE moderation_violations SET admin_action = 'pending' WHERE admin_action IS NULL;