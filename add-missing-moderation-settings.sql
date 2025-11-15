-- Добавляем недостающие настройки модерации в таблицу moderation_settings
INSERT INTO moderation_settings (setting_key, setting_value, setting_type, description) VALUES
('proxyapi_token', '', 'string', 'API ключ для доступа к 307 AI моделям через ProxyAPI'),
('ai_moderation_model', 'anthropic/claude-3-5-sonnet-latest', 'string', 'Единая AI модель для всех типов модерации'),
('ai_model_temperature', '0.1', 'string', 'Креативность AI ответов (0.0 - строго, 1.0 - креативно)'),
('ai_max_tokens', '150', 'string', 'Максимальное количество токенов в ответе AI')
ON CONFLICT (setting_key) DO NOTHING;

-- Проверяем результат
SELECT setting_key, setting_value, setting_type, description 
FROM moderation_settings 
WHERE setting_key IN ('proxyapi_token', 'ai_moderation_model', 'ai_model_temperature', 'ai_max_tokens')
ORDER BY setting_key;