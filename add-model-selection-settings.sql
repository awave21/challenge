-- Добавляем настройки для выбора AI моделей в системе модерации
-- Эти настройки позволят пользователям выбирать конкретные модели для разных типов задач

INSERT INTO moderation_settings (setting_key, setting_value, setting_type, description) VALUES
-- Основная модель для детекции спама
('ai_spam_detection_model', 'anthropic/claude-3-5-sonnet-latest', 'string', 'AI модель для детекции спама и рекламы'),

-- Модель для анализа контента
('ai_content_analysis_model', 'anthropic/claude-3-5-haiku-latest', 'string', 'AI модель для анализа содержимого сообщений'),

-- Модель для классификации нарушений
('ai_violation_classification_model', 'anthropic/claude-3-5-sonnet-latest', 'string', 'AI модель для классификации типов нарушений'),

-- Включение AI модерации
('ai_moderation_enabled', 'false', 'boolean', 'Использовать AI модели для модерации'),

-- Температура для AI моделей (креативность ответов)
('ai_model_temperature', '0.1', 'number', 'Температура для AI моделей (0.0-1.0)'),

-- Максимальное количество токенов для ответа
('ai_max_tokens', '150', 'number', 'Максимальное количество токенов в ответе AI модели'),

-- Провайдер AI сервиса
('ai_provider', 'proxyapi', 'string', 'Провайдер AI сервиса (proxyapi, openai, anthropic)')

ON CONFLICT (setting_key) DO UPDATE SET
    setting_value = EXCLUDED.setting_value,
    description = EXCLUDED.description,
    updated_at = CURRENT_TIMESTAMP;

-- Проверяем результат
SELECT setting_key, setting_value, setting_type, description
FROM moderation_settings
WHERE setting_key LIKE 'ai_%'
ORDER BY setting_key;