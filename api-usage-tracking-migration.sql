-- Миграция для отслеживания использования API модерации
-- Создаем таблицу для логирования запросов к внешним API

CREATE TABLE IF NOT EXISTS api_usage_log (
    id SERIAL PRIMARY KEY,
    provider VARCHAR(50) NOT NULL, -- 'huggingface', 'openai', 'yandex', 'rule_based'
    endpoint VARCHAR(255), -- URL эндпоинта или название модели
    request_tokens INTEGER DEFAULT 0, -- количество токенов в запросе
    response_tokens INTEGER DEFAULT 0, -- количество токенов в ответе
    cost_usd DECIMAL(10, 6) DEFAULT 0, -- стоимость запроса в USD
    success BOOLEAN DEFAULT true, -- успешность запроса
    error_message TEXT, -- сообщение об ошибке если есть
    request_data JSONB, -- данные запроса (без чувствительной информации)
    response_data JSONB, -- данные ответа
    processing_time_ms INTEGER, -- время обработки в миллисекундах
    telegram_id BIGINT, -- ID пользователя Telegram (если применимо)
    message_text_hash VARCHAR(64), -- хеш сообщения для дедупликации
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_api_usage_provider ON api_usage_log(provider);
CREATE INDEX IF NOT EXISTS idx_api_usage_created_at ON api_usage_log(created_at);
CREATE INDEX IF NOT EXISTS idx_api_usage_telegram_id ON api_usage_log(telegram_id);
CREATE INDEX IF NOT EXISTS idx_api_usage_success ON api_usage_log(success);

-- Таблица для хранения промптов модерации
CREATE TABLE IF NOT EXISTS moderation_prompts (
    id SERIAL PRIMARY KEY,
    provider VARCHAR(50) NOT NULL,
    prompt_type VARCHAR(100) NOT NULL, -- 'system', 'user', 'instruction'
    prompt_text TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_by_admin_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Индекс для промптов
CREATE INDEX IF NOT EXISTS idx_moderation_prompts_provider ON moderation_prompts(provider);
CREATE INDEX IF NOT EXISTS idx_moderation_prompts_active ON moderation_prompts(is_active);

-- Вставляем базовые промпты для каждого провайдера
INSERT INTO moderation_prompts (provider, prompt_type, prompt_text, description) VALUES
('huggingface', 'instruction', 'Analyze this message for toxicity and spam content. The message is in Russian.', 'Инструкция для HuggingFace модели'),
('openai', 'system', 'You are a content moderation system. Analyze messages for spam, toxicity, and inappropriate content. Respond with structured data about violations found.', 'Системный промпт для OpenAI'),
('yandex', 'instruction', 'Проанализируйте данное сообщение на предмет спама, токсичности и нарушений. Сообщение на русском языке.', 'Инструкция для Yandex API'),
('rule_based', 'description', 'Локальный анализ на основе регулярных выражений и ключевых слов. Проверяет паттерны спама, рекламы, контактной информации.', 'Описание работы локального детектора')
ON CONFLICT DO NOTHING;

-- Создаем представление для статистики API
CREATE OR REPLACE VIEW api_usage_stats AS
SELECT 
    provider,
    DATE(created_at) as usage_date,
    COUNT(*) as total_requests,
    COUNT(*) FILTER (WHERE success = true) as successful_requests,
    COUNT(*) FILTER (WHERE success = false) as failed_requests,
    SUM(request_tokens) as total_request_tokens,
    SUM(response_tokens) as total_response_tokens,
    SUM(cost_usd) as total_cost_usd,
    AVG(processing_time_ms) as avg_processing_time_ms,
    COUNT(DISTINCT telegram_id) as unique_users
FROM api_usage_log
GROUP BY provider, DATE(created_at)
ORDER BY usage_date DESC, provider;

-- Создаем функцию для очистки старых логов (старше 90 дней)
CREATE OR REPLACE FUNCTION cleanup_old_api_logs()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM api_usage_log 
    WHERE created_at < CURRENT_DATE - INTERVAL '90 days';
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Комментарии к таблицам
COMMENT ON TABLE api_usage_log IS 'Лог использования внешних API для модерации';
COMMENT ON TABLE moderation_prompts IS 'Промпты и инструкции для различных провайдеров модерации';
COMMENT ON VIEW api_usage_stats IS 'Статистика использования API по дням и провайдерам';