-- Назначение роли user всем пользователям без ролей
-- Выполняется один раз для исправления существующих пользователей

INSERT INTO user_roles (user_id, role_id, assigned_by, assigned_at, is_active)
SELECT 
    u.id,
    3, -- ID роли 'user'
    1, -- assigned_by = technomax2021 (owner)
    NOW(),
    true
FROM users u
WHERE NOT EXISTS (
    SELECT 1 
    FROM user_roles ur 
    WHERE ur.user_id = u.id 
    AND ur.role_id = 3 
    AND ur.is_active = true
);

-- Проверяем результат
SELECT 
    u.id,
    u.username,
    u.first_name,
    STRING_AGG(r.name, ', ') as roles
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
LEFT JOIN roles r ON ur.role_id = r.id
GROUP BY u.id, u.username, u.first_name
ORDER BY u.id;