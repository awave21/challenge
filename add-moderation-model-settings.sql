-- Создаем таблицу для настроек моделей модерации
CREATE TABLE IF NOT EXISTS moderation_model_settings (
    id SERIAL PRIMARY KEY,
    moderation_type VARCHAR(50) NOT NULL, -- 'spam_detection', 'toxicity_check', 'content_analysis'
    model_name VARCHAR(100) NOT NULL, -- 'anthropic/claude-sonnet-4-20250514', 'openai/gpt-4o', etc.
    temperature DECIMAL(3,2) DEFAULT 0.3,
    max_tokens INTEGER DEFAULT 500,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(moderation_type)
);

-- Добавляем базовые настройки
INSERT INTO moderation_model_settings (moderation_type, model_name, temperature, max_tokens) VALUES
('spam_detection', 'anthropic/claude-3-haiku', 0.1, 200),
('toxicity_check', 'anthropic/claude-sonnet-4-20250514', 0.2, 300),
('content_analysis', 'openai/gpt-4o', 0.3, 500)
ON CONFLICT (moderation_type) DO NOTHING;

-- Создаем функцию для обновления updated_at
CREATE OR REPLACE FUNCTION update_moderation_model_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Создаем триггер
DROP TRIGGER IF EXISTS update_moderation_model_settings_updated_at ON moderation_model_settings;
CREATE TRIGGER update_moderation_model_settings_updated_at
    BEFORE UPDATE ON moderation_model_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_moderation_model_settings_updated_at();

-- Проверяем результат
SELECT * FROM moderation_model_settings ORDER BY moderation_type;