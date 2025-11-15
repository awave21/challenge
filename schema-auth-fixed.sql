-- КРИТИЧЕСКАЯ МИГРАЦИЯ: Система авторизации (ИСПРАВЛЕННАЯ ВЕРСИЯ)
-- Правильный порядок: ТАБЛИЦЫ -> ФУНКЦИИ -> ДАННЫЕ -> ИНДЕКСЫ

-- ============================================================================
-- СОЗДАНИЕ ТАБЛИЦ (ПЕРВЫЙ ПРИОРИТЕТ)
-- ============================================================================

-- Таблица ролей
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL CHECK (name IN ('owner', 'admin', 'user')),
    level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 3),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Таблица связи пользователей и ролей
CREATE TABLE IF NOT EXISTS user_roles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by INTEGER REFERENCES users(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    UNIQUE(user_id, role_id)
);

-- Таблица прав доступа
CREATE TABLE IF NOT EXISTS permissions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    resource VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Таблица связи ролей и прав
CREATE TABLE IF NOT EXISTS role_permissions (
    id SERIAL PRIMARY KEY,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    UNIQUE(role_id, permission_id)
);

-- Таблица пользовательских сессий
CREATE TABLE IF NOT EXISTS user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE
);

-- Таблица неудачных попыток входа
CREATE TABLE IF NOT EXISTS failed_login_attempts (
    id SERIAL PRIMARY KEY,
    identifier VARCHAR(255) NOT NULL,
    ip_address INET,
    attempt_type VARCHAR(50) NOT NULL,
    attempted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    user_agent TEXT
);

-- Таблица аудита действий пользователей
CREATE TABLE IF NOT EXISTS audit_log (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    resource VARCHAR(100),
    resource_id INTEGER,
    details JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- ============================================================================
-- ФУНКЦИИ БЕЗОПАСНОСТИ (ВТОРОЙ ПРИОРИТЕТ)
-- ============================================================================

-- Функция для проверки прав пользователя
CREATE OR REPLACE FUNCTION check_user_permission(p_user_id INTEGER, p_permission_name VARCHAR)
RETURNS BOOLEAN AS $$
DECLARE
    has_permission BOOLEAN := FALSE;
BEGIN
    SELECT EXISTS(
        SELECT 1 
        FROM user_roles ur
        JOIN role_permissions rp ON ur.role_id = rp.role_id
        JOIN permissions p ON rp.permission_id = p.id
        WHERE ur.user_id = p_user_id 
        AND p.name = p_permission_name
    ) INTO has_permission;
    
    RETURN has_permission;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Функция для получения максимального уровня роли пользователя
CREATE OR REPLACE FUNCTION get_user_max_role_level(p_user_id INTEGER)
RETURNS INTEGER AS $$
DECLARE
    max_level INTEGER := 0;
BEGIN
    SELECT COALESCE(MAX(r.level), 0)
    FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = p_user_id
    INTO max_level;
    
    RETURN max_level;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Функция для очистки истекших сессий
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM user_sessions 
    WHERE expires_at < NOW() OR revoked_at IS NOT NULL;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- ТРИГГЕРЫ (ТРЕТИЙ ПРИОРИТЕТ)
-- ============================================================================

-- Триггер для автоматического обновления last_activity в сессиях
CREATE OR REPLACE FUNCTION update_session_activity()
RETURNS TRIGGER AS $$
BEGIN
    NEW.last_activity = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_session_activity ON user_sessions;
CREATE TRIGGER trigger_update_session_activity
    BEFORE UPDATE ON user_sessions
    FOR EACH ROW
    EXECUTE FUNCTION update_session_activity();

-- ============================================================================
-- НАЧАЛЬНЫЕ ДАННЫЕ (ЧЕТВЕРТЫЙ ПРИОРИТЕТ)
-- ============================================================================

-- Вставка базовых ролей
INSERT INTO roles (name, level, description) VALUES
    ('owner', 3, 'Владелец системы - полные права доступа'),
    ('admin', 2, 'Администратор - управление пользователями и контентом'),
    ('user', 1, 'Обычный пользователь - базовые права доступа')
ON CONFLICT (name) DO NOTHING;

-- Вставка базовых прав доступа
INSERT INTO permissions (name, description, resource, action) VALUES
    ('users.read', 'Просмотр пользователей', 'users', 'read'),
    ('users.write', 'Создание и редактирование пользователей', 'users', 'write'),
    ('users.delete', 'Удаление пользователей', 'users', 'delete'),
    ('users.manage_roles', 'Управление ролями пользователей', 'users', 'manage_roles'),
    ('challenges.read', 'Просмотр челленджей', 'challenges', 'read'),
    ('challenges.write', 'Создание и редактирование челленджей', 'challenges', 'write'),
    ('challenges.delete', 'Удаление челленджей', 'challenges', 'delete'),
    ('submissions.read', 'Просмотр заявок', 'submissions', 'read'),
    ('submissions.write', 'Создание заявок', 'submissions', 'write'),
    ('submissions.moderate', 'Модерация заявок', 'submissions', 'moderate'),
    ('system.admin', 'Администрирование системы', 'system', 'admin'),
    ('system.audit', 'Просмотр логов аудита', 'system', 'audit')
ON CONFLICT (name) DO NOTHING;

-- Назначение прав ролям
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE 
    (r.name = 'owner') OR
    (r.name = 'admin' AND p.name NOT IN ('users.manage_roles', 'system.admin')) OR
    (r.name = 'user' AND p.name IN ('challenges.read', 'submissions.read', 'submissions.write'))
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ============================================================================
-- ИНДЕКСЫ ДЛЯ ПРОИЗВОДИТЕЛЬНОСТИ (ПОСЛЕДНИЙ ПРИОРИТЕТ)
-- ============================================================================

-- Индексы для ролей
CREATE INDEX IF NOT EXISTS idx_roles_name ON roles(name);
CREATE INDEX IF NOT EXISTS idx_roles_level ON roles(level);

-- Индексы для связи пользователей и ролей
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON user_roles(role_id);

-- Индексы для прав доступа
CREATE INDEX IF NOT EXISTS idx_permissions_name ON permissions(name);
CREATE INDEX IF NOT EXISTS idx_permissions_resource ON permissions(resource);

-- Индексы для сессий
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);

-- Индексы для аудита
CREATE INDEX IF NOT EXISTS idx_audit_log_user_id ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at);

-- ============================================================================
-- ПРЕДСТАВЛЕНИЯ ДЛЯ УДОБСТВА
-- ============================================================================

-- Представление пользователей с их ролями
CREATE OR REPLACE VIEW user_roles_view AS
SELECT 
    u.id as user_id,
    u.username,
    u.telegram_id,
    r.name as role_name,
    r.level as role_level,
    ur.assigned_at
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id
LEFT JOIN roles r ON ur.role_id = r.id;

-- Представление активных сессий
CREATE OR REPLACE VIEW active_sessions_view AS
SELECT 
    s.id,
    s.user_id,
    u.username,
    s.session_token,
    s.ip_address,
    s.created_at,
    s.last_activity,
    s.expires_at
FROM user_sessions s
JOIN users u ON s.user_id = u.id
WHERE s.expires_at > NOW() AND s.revoked_at IS NULL;