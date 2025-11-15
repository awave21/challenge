-- Создание таблицы для хранения результатов анализа сообщений
CREATE TABLE IF NOT EXISTS analyzed_messages (
    id SERIAL PRIMARY KEY,
    telegram_id BIGINT NOT NULL,
    username VARCHAR(255),
    message_text TEXT NOT NULL,
    is_spam BOOLEAN DEFAULT FALSE,
    is_advertisement BOOLEAN DEFAULT FALSE,
    contains_banned_words BOOLEAN DEFAULT FALSE,
    detected_patterns JSONB DEFAULT '[]'::jsonb,
    severity_score INTEGER DEFAULT 0,
    recommended_action VARCHAR(50) DEFAULT 'none',
    ai_model_used VARCHAR(255),
    ai_confidence DECIMAL(3,2),
    tokens_used INTEGER,
    analysis_timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Создание индексов для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_analyzed_messages_telegram_id ON analyzed_messages (telegram_id);
CREATE INDEX IF NOT EXISTS idx_analyzed_messages_timestamp ON analyzed_messages (analysis_timestamp);
CREATE INDEX IF NOT EXISTS idx_analyzed_messages_spam ON analyzed_messages (is_spam);
CREATE INDEX IF NOT EXISTS idx_analyzed_messages_model ON analyzed_messages (ai_model_used);

-- Комментарии к таблице и колонкам
COMMENT ON TABLE analyzed_messages IS 'Результаты анализа сообщений через AI модерацию';
COMMENT ON COLUMN analyzed_messages.telegram_id IS 'ID пользователя в Telegram';
COMMENT ON COLUMN analyzed_messages.username IS 'Username пользователя в Telegram';
COMMENT ON COLUMN analyzed_messages.message_text IS 'Текст анализируемого сообщения';
COMMENT ON COLUMN analyzed_messages.is_spam IS 'Обнаружен ли спам';
COMMENT ON COLUMN analyzed_messages.is_advertisement IS 'Обнаружена ли реклама';
COMMENT ON COLUMN analyzed_messages.contains_banned_words IS 'Содержит ли запрещенные слова';
COMMENT ON COLUMN analyzed_messages.detected_patterns IS 'JSON массив обнаруженных паттернов';
COMMENT ON COLUMN analyzed_messages.severity_score IS 'Оценка серьезности нарушения (0-10)';
COMMENT ON COLUMN analyzed_messages.recommended_action IS 'Рекомендуемое действие: none, warning, mute, review, ban';
COMMENT ON COLUMN analyzed_messages.ai_model_used IS 'Использованная AI модель для анализа';
COMMENT ON COLUMN analyzed_messages.ai_confidence IS 'Уверенность AI модели (0.00-1.00)';
COMMENT ON COLUMN analyzed_messages.tokens_used IS 'Количество токенов использованных для анализа';
COMMENT ON COLUMN analyzed_messages.analysis_timestamp IS 'Время проведения анализа';