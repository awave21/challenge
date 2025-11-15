-- Создание таблицы для хранения API токенов модерации
CREATE TABLE IF NOT EXISTS moderation_api_tokens (
    id SERIAL PRIMARY KEY,
    provider VARCHAR(20) NOT NULL CHECK (provider IN ('openai', 'huggingface', 'yandex')),
    token TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    last_used TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider)
);

-- Создание индексов
CREATE INDEX IF NOT EXISTS idx_moderation_api_tokens_provider ON moderation_api_tokens(provider);
CREATE INDEX IF NOT EXISTS idx_moderation_api_tokens_active ON moderation_api_tokens(is_active);

-- Комментарии к таблице и колонкам
COMMENT ON TABLE moderation_api_tokens IS 'Хранение API токенов для внешних сервисов модерации';
COMMENT ON COLUMN moderation_api_tokens.provider IS 'Провайдер API (openai, huggingface, yandex)';
COMMENT ON COLUMN moderation_api_tokens.token IS 'API токен (зашифрован)';
COMMENT ON COLUMN moderation_api_tokens.description IS 'Описание токена';
COMMENT ON COLUMN moderation_api_tokens.is_active IS 'Активен ли токен';
COMMENT ON COLUMN moderation_api_tokens.last_used IS 'Время последнего использования';