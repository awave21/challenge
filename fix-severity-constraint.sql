-- Исправление constraint для severity в moderation_violations
-- Проблема: constraint ограничивает severity от 1 до 3, но система использует 1-10

-- Удаляем старый constraint
ALTER TABLE moderation_violations DROP CONSTRAINT IF EXISTS chk_violation_severity;

-- Добавляем новый constraint с правильным диапазоном
ALTER TABLE moderation_violations ADD CONSTRAINT chk_violation_severity 
    CHECK (severity >= 1 AND severity <= 10);

-- Проверяем результат
SELECT conname, pg_get_constraintdef(oid) as definition 
FROM pg_constraint 
WHERE conrelid = 'moderation_violations'::regclass AND contype = 'c';