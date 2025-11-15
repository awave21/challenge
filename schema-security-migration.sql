-- КРИТИЧЕСКАЯ МИГРАЦИЯ: Система авторизации для ChallengeArsenBot
-- ВНИМАНИЕ: Выполнять только после резервного копирования БД
-- Эта миграция добавляет ролевую модель к существующей схеме

-- ============================================================================
-- СОЗДАНИЕ ТАБЛИЦ СИСТЕМЫ АВТОРИЗАЦИИ
-- ============================================================================

-- Таблица ролей
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL CHECK (name IN ('owner', 'admin', 'user')),
    description TEXT,
    level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 3),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Связь пользователей с ролями
CREATE TABLE IF NOT EXISTS user_roles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by INTEGER REFERENCES users(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    UNIQUE(user_id, role_id)
);

-- Сессии пользователей для JWT
CREATE TABLE IF NOT EXISTS user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    refresh_token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    refresh_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    ip_address INET,
    user_agent TEXT,
    device_info JSONB,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    revoked_reason VARCHAR(100)
);

-- Аудит действий пользователей
CREATE TABLE IF NOT EXISTS audit_log (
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
    success BOOLEAN DEFAULT TRUE NOT NULL,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Права доступа (для гибкости системы)
CREATE TABLE IF NOT EXISTS permissions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    resource VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Связь ролей с правами
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    PRIMARY KEY (role_id, permission_id)
);

-- ============================================================================
-- ИНДЕКСЫ ДЛЯ ПРОИЗВОДИТЕЛЬНОСТИ
-- ============================================================================

-- Индексы для user_roles
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_active ON user_roles(is_active);
CREATE INDEX IF NOT EXISTS idx_user_roles_expires ON user_roles(expires_at) WHERE expires_at IS NOT NULL;

-- Индексы для user_sessions
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_refresh ON user_sessions(refresh_token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);

-- Индексы для audit_log
CREATE INDEX IF NOT EXISTS idx_audit_log_user_id ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_log_resource ON audit_log(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_success ON audit_log(success);

-- Индексы для permissions
CREATE INDEX IF NOT EXISTS idx_permissions_resource_action ON permissions(resource, action);
CREATE INDEX IF NOT EXISTS idx_permissions_active ON permissions(is_active);

-- ============================================================================
-- РАСШИРЕНИЕ СУЩЕСТВУЮЩЕЙ ТАБЛИЦЫ USERS
-- ============================================================================

-- Добавление полей для расширенной аутентификации
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT 'UTC';
ALTER TABLE users ADD COLUMN IF NOT EXISTS language VARCHAR(10) DEFAULT 'ru';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES users(id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL;

-- Индексы для новых полей users
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_verified ON users(is_verified);
CREATE INDEX IF NOT EXISTS idx_users_last_login ON users(last_login_at);
CREATE INDEX IF NOT EXISTS idx_users_locked ON users(locked_until) WHERE locked_until IS NOT NULL;

-- ============================================================================
-- ПРЕДУСТАНОВЛЕННЫЕ ДАННЫЕ
-- ============================================================================

-- Создание базовых ролей
INSERT INTO roles (name, description, level) VALUES 
('user', 'Обычный пользователь с базовыми правами доступа', 1),
('admin', 'Администратор с расширенными правами управления', 2),
('owner', 'Владелец системы с полными правами доступа', 3)
ON CONFLICT (name) DO NOTHING;

-- Создание базовых прав доступа
INSERT INTO permissions (name, description, resource, action) VALUES 
-- Права на пользователей
('users:read', 'Просмотр списка пользователей', 'users', 'read'),
('users:read_own', 'Просмотр собственного профиля', 'users', 'read_own'),
('users:write', 'Управление пользователями (блокировка, баллы)', 'users', 'write'),
('users:delete', 'Удаление пользователей', 'users', 'delete'),

-- Права на задания
('challenges:read', 'Просмотр заданий', 'challenges', 'read'),
('challenges:write', 'Создание и редактирование заданий', 'challenges', 'write'),
('challenges:delete', 'Удаление заданий', 'challenges', 'delete'),

-- Права на отчеты
('submissions:read', 'Просмотр отчетов пользователей', 'submissions', 'read'),
('submissions:read_own', 'Просмотр собственных отчетов', 'submissions', 'read_own'),
('submissions:moderate', 'Модерация отчетов', 'submissions', 'moderate'),

-- Права на рейтинг
('leaderboard:read', 'Просмотр турнирной таблицы', 'leaderboard', 'read'),

-- Административные права
('admin:settings', 'Управление системными настройками', 'admin', 'settings'),
('admin:roles', 'Управление ролями пользователей', 'admin', 'roles'),
('admin:audit', 'Просмотр журнала аудита', 'admin', 'audit'),
('admin:banned_words', 'Управление запрещенными словами', 'admin', 'banned_words')
ON CONFLICT (name) DO NOTHING;

-- Назначение прав ролям
-- Права для роли 'user'
INSERT INTO role_permissions (role_id, permission_id) 
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'user' AND p.name IN (
    'users:read_own',
    'challenges:read',
    'submissions:read_own',
    'leaderboard:read'
)
ON CONFLICT DO NOTHING;

-- Права для роли 'admin' (все права кроме управления ролями)
INSERT INTO role_permissions (role_id, permission_id) 
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'admin' AND p.name NOT IN ('admin:roles')
ON CONFLICT DO NOTHING;

-- Права для роли 'owner' (все права)
INSERT INTO role_permissions (role_id, permission_id) 
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'owner'
ON CONFLICT DO NOTHING;

-- ============================================================================
-- НАЗНАЧЕНИЕ РОЛЕЙ СУЩЕСТВУЮЩИМ ПОЛЬЗОВАТЕЛЯМ
-- ============================================================================

-- Назначение роли 'user' всем существующим пользователям
INSERT INTO user_roles (user_id, role_id, assigned_by)
SELECT u.id, r.id, NULL
FROM users u, roles r 
WHERE r.name = 'user'
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur 
    WHERE ur.user_id = u.id
  );

-- ВАЖНО: Назначение первого владельца системы
-- ЗАМЕНИТЕ 123456789 на реальный telegram_id владельца системы
-- INSERT INTO user_roles (user_id, role_id, assigned_by)
-- SELECT u.id, r.id, u.id
-- FROM users u, roles r 
-- WHERE r.name = 'owner' 
--   AND u.telegram_id = 123456789;

-- ============================================================================
-- ФУНКЦИИ ДЛЯ РАБОТЫ С РОЛЯМИ
-- ============================================================================

-- Функция проверки прав пользователя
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
          AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
          AND p.name = p_permission_name
          AND p.is_active = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Функция получения максимального уровня роли пользователя
CREATE OR REPLACE FUNCTION get_user_max_role_level(p_user_id INTEGER) 
RETURNS INTEGER AS $$
BEGIN
    RETURN COALESCE(
        (SELECT MAX(r.level) 
         FROM user_roles ur 
         JOIN roles r ON ur.role_id = r.id 
         WHERE ur.user_id = p_user_id 
           AND ur.is_active = true 
           AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
           AND r.is_active = true),
        1
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Функция получения ролей пользователя
CREATE OR REPLACE FUNCTION get_user_roles(p_user_id INTEGER)
RETURNS TABLE(role_id INTEGER, role_name VARCHAR, role_level INTEGER) AS $$
BEGIN
    RETURN QUERY
    SELECT r.id, r.name, r.level
    FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = p_user_id
      AND ur.is_active = true
      AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
      AND r.is_active = true
    ORDER BY r.level DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- ПРЕДСТАВЛЕНИЯ ДЛЯ УДОБСТВА
-- ============================================================================

-- Представление пользователей с ролями
CREATE OR REPLACE VIEW users_with_roles AS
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
    u.is_verified,
    COALESCE(
        JSON_AGG(
            JSON_BUILD_OBJECT(
                'role_id', r.id,
                'role_name', r.name,
                'role_level', r.level,
                'assigned_at', ur.assigned_at,
                'expires_at', ur.expires_at
            )
        ) FILTER (WHERE r.id IS NOT NULL),
        '[]'::json
    ) as roles,
    COALESCE(MAX(r.level), 1) as max_role_level
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id 
    AND ur.is_active = true 
    AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
GROUP BY u.id;

-- Представление активных сессий
CREATE OR REPLACE VIEW active_sessions AS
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

-- ============================================================================
-- ТРИГГЕРЫ ДЛЯ АУДИТА
-- ============================================================================

-- Функция для триггера аудита
CREATE OR REPLACE FUNCTION audit_trigger_function() 
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_log (
        user_id, action, resource_type, resource_id, 
        old_values, new_values, ip_address
    ) VALUES (
        COALESCE(
            NULLIF(current_setting('app.current_user_id', true), '')::INTEGER, 
            0
        ),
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

-- Применение триггеров аудита к критическим таблицам
DROP TRIGGER IF EXISTS audit_users_trigger ON users;
CREATE TRIGGER audit_users_trigger
    AFTER INSERT OR UPDATE OR DELETE ON users
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

DROP TRIGGER IF EXISTS audit_user_roles_trigger ON user_roles;
CREATE TRIGGER audit_user_roles_trigger
    AFTER INSERT OR UPDATE OR DELETE ON user_roles
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

DROP TRIGGER IF EXISTS audit_challenges_trigger ON challenges;
CREATE TRIGGER audit_challenges_trigger
    AFTER INSERT OR UPDATE OR DELETE ON challenges
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

-- ============================================================================
-- ОБНОВЛЕНИЕ НАСТРОЕК БЕЗОПАСНОСТИ
-- ============================================================================

-- Добавление настроек безопасности в admin_settings
INSERT INTO admin_settings (key, value) VALUES 
('security.jwt_secret', 'CHANGE_THIS_SECRET_KEY_IMMEDIATELY'),
('security.jwt_expires_in', '15m'),
('security.refresh_expires_in', '7d'),
('security.max_login_attempts', '5'),
('security.lockout_duration', '15m'),
('security.require_2fa', 'false'),
('security.session_timeout', '24h'),
('security.max_sessions_per_user', '5'),
('security.password_min_length', '8'),
('security.rate_limit_window', '15m'),
('security.rate_limit_max_requests', '100')
ON CONFLICT (key) DO UPDATE SET 
    value = EXCLUDED.value,
    updated_at = CURRENT_TIMESTAMP;

-- ============================================================================
-- КОММЕНТАРИИ ДЛЯ ДОКУМЕНТАЦИИ
-- ============================================================================

COMMENT ON TABLE roles IS 'Роли пользователей в системе';
COMMENT ON TABLE user_roles IS 'Связь пользователей с ролями';
COMMENT ON TABLE user_sessions IS 'Активные сессии пользователей для JWT';
COMMENT ON TABLE audit_log IS 'Журнал аудита всех действий пользователей';
COMMENT ON TABLE permissions IS 'Права доступа в системе';
COMMENT ON TABLE role_permissions IS 'Связь ролей с правами доступа';

COMMENT ON COLUMN roles.level IS 'Уровень роли: 1=User, 2=Admin, 3=Owner';
COMMENT ON COLUMN user_roles.expires_at IS 'Дата истечения роли (NULL = бессрочно)';
COMMENT ON COLUMN user_sessions.session_token IS 'JWT токен доступа';
COMMENT ON COLUMN user_sessions.refresh_token IS 'Токен для обновления JWT';
COMMENT ON COLUMN audit_log.success IS 'Успешность выполнения операции';

-- ============================================================================
-- ЗАВЕРШЕНИЕ МИГРАЦИИ
-- ============================================================================

-- Обновление версии схемы
INSERT INTO admin_settings (key, value) VALUES 
('schema.version', '2.0.0'),
('schema.security_migration_date', NOW()::TEXT)
ON CONFLICT (key) DO UPDATE SET 
    value = EXCLUDED.value,
    updated_at = CURRENT_TIMESTAMP;

-- Логирование завершения миграции
DO $$
BEGIN
    RAISE NOTICE 'КРИТИЧЕСКАЯ МИГРАЦИЯ ЗАВЕРШЕНА: Система авторизации установлена';
    RAISE NOTICE 'ВНИМАНИЕ: Необходимо назначить первого владельца системы!';
    RAISE NOTICE 'ВНИМАНИЕ: Измените JWT secret в настройках безопасности!';
END $$;