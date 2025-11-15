-- Добавляем поля для отложенной публикации заданий
ALTER TABLE challenges 
ADD COLUMN publish_at TIMESTAMP,
ADD COLUMN is_published BOOLEAN DEFAULT true,
ADD COLUMN published_at TIMESTAMP;

-- Для существующих заданий устанавливаем is_published = true и published_at = created_at
UPDATE challenges 
SET is_published = true, published_at = created_at 
WHERE is_published IS NULL;

-- Создаем индекс для быстрого поиска заданий к публикации
CREATE INDEX idx_challenges_publish_at ON challenges(publish_at) WHERE publish_at IS NOT NULL AND is_published = false;

-- Комментарии к полям
COMMENT ON COLUMN challenges.publish_at IS 'Время запланированной публикации (NULL = опубликовать сразу)';
COMMENT ON COLUMN challenges.is_published IS 'Флаг публикации задания (false = ожидает публикации)';
COMMENT ON COLUMN challenges.published_at IS 'Время фактической публикации задания';