-- Добавляем тестовые паттерны для проверки системы модерации

-- Добавляем запрещенные слова для тестов
INSERT INTO banned_words (word, is_active, created_at) VALUES 
('спам', true, NOW()),
('реклама', true, NOW()),
('блять', true, NOW()),
('хуй', true, NOW()),
('пидор', true, NOW())
ON CONFLICT (word) DO UPDATE SET is_active = true;

-- Добавляем паттерны спама для тестов
INSERT INTO spam_patterns (pattern_type, pattern_value, severity, is_active, created_at) VALUES 
('keyword', 'спам|реклама|продам|куплю', 2, true, NOW()),
('profanity', 'блять|хуй|пидор|сука|говно', 3, true, NOW()),
('caps', '[А-ЯA-Z]{10,}', 1, true, NOW()),
('repeated', '(.)\1{4,}', 1, true, NOW())
ON CONFLICT (pattern_type, pattern_value) DO UPDATE SET is_active = true;