-- Добавляем настройки для автоматической модерации
INSERT INTO moderation_settings (setting_key, setting_value, setting_type, description) VALUES
('auto_delete_messages', 'true', 'boolean', 'Автоматически удалять сообщения нарушителей'),
('auto_mute_users', 'true', 'boolean', 'Автоматически блокировать пользователей при нарушениях'),
('auto_mute_duration_minutes', '60', 'number', 'Длительность автоматической блокировки в минутах'),
('auto_action_severity_threshold', '4', 'number', 'Минимальная серьезность для автоматических действий (1-10)'),
('send_user_warnings', 'true', 'boolean', 'Отправлять предупреждения пользователям о нарушениях'),
('warning_message_template', '⚠️ <b>Предупреждение о нарушении</b>

🚫 Ваше сообщение было удалено, так как оно нарушает правила сообщества.

<b>Причина:</b> {reason}

<b>Что делать дальше:</b>
• Ознакомьтесь с правилами сообщества
• Избегайте подобных нарушений в будущем
• При повторных нарушениях возможна блокировка

💡 <i>Спасибо за понимание и соблюдение правил!</i>', 'string', 'Шаблон сообщения-предупреждения пользователю')
ON CONFLICT (setting_key) DO UPDATE SET
    setting_value = EXCLUDED.setting_value,
    description = EXCLUDED.description,
    updated_at = CURRENT_TIMESTAMP;