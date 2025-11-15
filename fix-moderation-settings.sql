-- Добавляем отсутствующие настройки модерации
INSERT INTO moderation_settings (setting_key, setting_value, setting_type, description) VALUES
('spam_detection_sensitivity', '5', 'number', 'Уровень чувствительности детекции спама от 1 до 10'),
('url_detection_enabled', 'true', 'boolean', 'Проверять сообщения на наличие подозрительных ссылок'),
('keyword_detection_enabled', 'true', 'boolean', 'Проверять сообщения на запрещенные ключевые слова'),
('phone_detection_enabled', 'true', 'boolean', 'Проверять сообщения на номера телефонов'),
('auto_action_threshold', '2', 'number', 'Минимальная серьезность для автоматических действий (1-3)'),
('ban_after_violations', '3', 'number', 'Количество нарушений для автоматического бана'),
('admin_chat_id', '', 'string', 'Telegram ID чата для отправки уведомлений'),
('notification_min_severity', '2', 'number', 'Минимальный уровень серьезности для отправки уведомлений (1-3)')
ON CONFLICT (setting_key) DO NOTHING;

-- Обновляем существующие настройки для соответствия фронтенду
UPDATE moderation_settings SET setting_key = 'admin_chat_id' WHERE setting_key = 'admin_telegram_id';