-- Обновляем порог серьезности для автодействий с 4 на 7
UPDATE moderation_settings 
SET setting_value = '7' 
WHERE setting_key = 'auto_action_severity_threshold';

-- Проверяем результат
SELECT setting_key, setting_value 
FROM moderation_settings 
WHERE setting_key = 'auto_action_severity_threshold';