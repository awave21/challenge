# Детальная схема базы данных для системы авторизации

## 🗄️ РАСШИРЕНИЕ СУЩЕСТВУЮЩЕЙ СХЕМЫ

### Анализ текущей структуры
Существующая [`schema.sql`](schema.sql) содержит базовые таблицы:
- `users` - пользователи без ролевой модели
- `challenges` - задания
- `submissions` - отчеты пользователей
- `banned_words` - фильтрация контента
- `admin_settings` - настройки системы

**КРИТИЧЕСКАЯ ПРОБЛЕМА**: Отсутствует система ролей и аутентификации.

## 🔧 НОВЫЕ ТАБЛИЦЫ ДЛЯ БЕЗОПАСНОСТИ

### 1. Таблица ролей
```sql
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL CHECK (name IN ('owner', 'admin', 'user')),
    description TEXT,
    level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 3),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Предустановленные роли
INSERT INTO roles (name, description, level) VALUES 
('user', 'Обычный пользователь с базовыми правами', 1),
('admin', 'Администратор с расширенными правами', 2),
('owner', 'Владелец системы с полными правами', 3);
```

### 2. Связь пользователей с ролями
```sql
CREATE TABLE user_roles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by INTEGER REFERENCES users(id), -- кто назначил роль
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE, -- опционально для временных ролей
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE(user_id, role_id)
);

-- Индексы для производительности
CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX idx_user_roles_active ON user_roles(is_active);
```

### 3. Сессии пользователей
```sql
CREATE TABLE user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    refresh_token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    refresh_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    ip_address INET,
    user_agent TEXT,
    device_info JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    revoked_at TIMESTAMP WITH TIME ZONE,
    revoked_reason VARCHAR(100)
);

-- Индексы для быстрого поиска
CREATE INDEX idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_refresh ON user_sessions(refresh_token);
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_active ON user_sessions(is_active);
CREATE INDEX idx_user_sessions_expires ON user_sessions(expires_at);
```

### 4. Аудит действий
```sql
CREATE TABLE audit_log (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    session_id INTEGER REFERENCES user_sessions(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id INTEGER,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    success BOOLEAN DEFAULT TRUE,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Партиционирование по дате для производительности
CREATE INDEX idx_audit_log_user_id ON audit_log(user_id);
CREATE INDEX idx_audit_log_action ON audit_log(action);
CREATE INDEX idx_audit_log_created_at ON audit_log(created_at);
CREATE INDEX idx_audit_log_resource ON audit_log(resource_type, resource_id);
```

### 5. Права доступа (для гибкости)
```sql
CREATE TABLE permissions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    resource VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Базовые права
INSERT INTO permissions (name, description, resource, action) VALUES 
-- Пользователи
('users:read', 'Просмотр пользователей', 'users', 'read'),
('users:write', 'Управление пользователями', 'users', 'write'),
('users:delete', 'Удаление пользователей', 'users', 'delete'),
-- Задания
('challenges:read', 'Просмотр заданий', 'challenges', 'read'),
('challenges:write', 'Создание/редактирование заданий', 'challenges', 'write'),
('challenges:delete', 'Удаление заданий', 'challenges', 'delete'),
-- Отчеты
('submissions:read', 'Просмотр отчетов', 'submissions', 'read'),
('submissions:moderate', 'Модерация отчетов', 'submissions', 'moderate'),
-- Администрирование
('admin:settings', 'Системные настройки', 'admin', 'settings'),
('admin:roles', 'Управление ролями', 'admin', 'roles'),
('admin:audit', 'Просмотр аудита', 'admin', 'audit');
```

### 6. Связь ролей с правами
```sql
CREATE TABLE role_permissions (
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (role_id, permission_id)
);

-- Назначение прав ролям
INSERT INTO role_permissions (role_id, permission_id) 
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'user' AND p.name IN ('challenges:read', 'submissions:read');

INSERT INTO role_permissions (role_id, permission_id) 
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'admin' AND p.name NOT LIKE 'admin:roles';

INSERT INTO role_permissions (role_id, permission_id) 
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'owner';
```

## 🔄 МОДИФИКАЦИИ СУЩЕСТВУЮЩИХ ТАБЛИЦ

### Расширение таблицы users
```sql
-- Добавление полей для аутентификации
ALTER TABLE users ADD COLUMN password_hash VARCHAR(255); -- для будущего расширения
ALTER TABLE users ADD COLUMN email VARCHAR(255); -- опционально
ALTER TABLE users ADD COLUMN phone VARCHAR(20); -- опционально
ALTER TABLE users ADD COLUMN avatar_url TEXT;
ALTER TABLE users ADD COLUMN timezone VARCHAR(50) DEFAULT 'UTC';
ALTER TABLE users ADD COLUMN language VARCHAR(10) DEFAULT 'ru';
ALTER TABLE users ADD COLUMN is_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN last_login_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN locked_until TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN created_by INTEGER REFERENCES users(id);
ALTER TABLE users ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- Индексы для новых полей
CREATE INDEX idx_users_email ON users(email) WHERE email IS NOT NULL;
CREATE INDEX idx_users_verified ON users(is_verified);
CREATE INDEX idx_users_last_login ON users(last_login_at);
```

### Расширение таблицы admin_settings
```sql
-- Добавление настроек безопасности
INSERT INTO admin_settings (key, value) VALUES 
('security.jwt_secret', 'CHANGE_THIS_SECRET_KEY'),
('security.jwt_expires_in', '15m'),
('security.refresh_expires_in', '7d'),
('security.max_login_attempts', '5'),
('security.lockout_duration', '15m'),
('security.require_2fa', 'false'),
('security.session_timeout', '24h'),
('security.password_min_length', '8');
```

## 📊 ПРЕДСТАВЛЕНИЯ ДЛЯ УДОБСТВА

### Представление пользователей с ролями
```sql
CREATE VIEW users_with_roles AS
SELECT 
    u.id,
    u.telegram_id,
    u.username,
    u.first_name,
    u.last_name,
    u.points,
    u.is_blocked,
    u.joined_at,
    u.last_activity,
    u.last_login_at,
    COALESCE(
        JSON_AGG(
            JSON_BUILD_OBJECT(
                'role_id', r.id,
                'role_name', r.name,
                'role_level', r.level,
                'assigned_at', ur.assigned_at
            )
        ) FILTER (WHERE r.id IS NOT NULL),
        '[]'::json
    ) as roles,
    COALESCE(MAX(r.level), 1) as max_role_level
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
GROUP BY u.id;
```

### Представление активных сессий
```sql
CREATE VIEW active_sessions AS
SELECT 
    s.id,
    s.user_id,
    u.username,
    u.first_name,
    s.created_at,
    s.last_used_at,
    s.expires_at,
    s.ip_address,
    s.user_agent,
    EXTRACT(EPOCH FROM (s.expires_at - NOW())) / 60 as minutes_until_expiry
FROM user_sessions s
JOIN users u ON s.user_id = u.id
WHERE s.is_active = true 
  AND s.expires_at > NOW()
ORDER BY s.last_used_at DESC;
```

## 🔒 ФУНКЦИИ БЕЗОПАСНОСТИ

### Функция проверки прав
```sql
CREATE OR REPLACE FUNCTION check_user_permission(
    p_user_id INTEGER,
    p_permission_name VARCHAR
) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM user_roles ur
        JOIN role_permissions rp ON ur.role_id = rp.role_id
        JOIN permissions p ON rp.permission_id = p.id
        WHERE ur.user_id = p_user_id 
          AND ur.is_active = true
          AND p.name = p_permission_name
          AND p.is_active = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### Функция получения максимального уровня роли
```sql
CREATE OR REPLACE FUNCTION get_user_max_role_level(p_user_id INTEGER) 
RETURNS INTEGER AS $$
BEGIN
    RETURN COALESCE(
        (SELECT MAX(r.level) 
         FROM user_roles ur 
         JOIN roles r ON ur.role_id = r.id 
         WHERE ur.user_id = p_user_id 
           AND ur.is_active = true 
           AND r.is_active = true),
        1
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### Триггер для аудита
```sql
CREATE OR REPLACE FUNCTION audit_trigger_function() 
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_log (
        user_id, action, resource_type, resource_id, 
        old_values, new_values, ip_address
    ) VALUES (
        COALESCE(current_setting('app.current_user_id', true)::INTEGER, 0),
        TG_OP,
        TG_TABLE_NAME,
        COALESCE(NEW.id, OLD.id),
        CASE WHEN TG_OP = 'DELETE' THEN row_to_json(OLD) ELSE NULL END,
        CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN row_to_json(NEW) ELSE NULL END,
        inet_client_addr()
    );
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Применение триггера к критическим таблицам
CREATE TRIGGER audit_users_trigger
    AFTER INSERT OR UPDATE OR DELETE ON users
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

CREATE TRIGGER audit_user_roles_trigger
    AFTER INSERT OR UPDATE OR DELETE ON user_roles
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();
```

## 🚀 МИГРАЦИОННАЯ СТРАТЕГИЯ

### Этапы внедрения
1. **Создание новых таблиц** - без нарушения работы
2. **Назначение базовых ролей** - всем существующим пользователям роль 'user'
3. **Создание первого владельца** - назначение роли 'owner'
4. **Постепенное внедрение проверок** - добавление middleware
5. **Полное переключение** - обязательная авторизация

### Скрипт первоначальной настройки
```sql
-- Назначение роли 'user' всем существующим пользователям
INSERT INTO user_roles (user_id, role_id, assigned_by)
SELECT u.id, r.id, NULL
FROM users u, roles r 
WHERE r.name = 'user'
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur 
    WHERE ur.user_id = u.id
  );

-- Создание первого владельца (замените telegram_id на реальный)
INSERT INTO user_roles (user_id, role_id, assigned_by)
SELECT u.id, r.id, u.id
FROM users u, roles r 
WHERE r.name = 'owner' 
  AND u.telegram_id = 123456789; -- ЗАМЕНИТЬ НА РЕАЛЬНЫЙ ID
```

## ⚠️ КРИТИЧЕСКИЕ ЗАМЕЧАНИЯ

1. **Немедленная реализация обязательна** - система критически уязвима
2. **Тестирование на dev-среде** - перед продакшеном
3. **Резервное копирование** - перед миграцией
4. **Мониторинг производительности** - новые индексы и триггеры
5. **Документирование изменений** - для команды разработки

Эта схема обеспечивает надежную основу для системы авторизации с возможностью расширения.