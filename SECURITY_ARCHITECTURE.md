# Архитектура системы безопасности ChallengeArsenBot

## 🚨 КРИТИЧЕСКИЙ АНАЛИЗ ТЕКУЩЕГО СОСТОЯНИЯ

### Выявленные уязвимости
- **КРИТИЧНО**: Полное отсутствие аутентификации
- **КРИТИЧНО**: Отсутствие авторизации и контроля доступа
- **КРИТИЧНО**: Прямой доступ к административным функциям
- **ВЫСОКИЙ**: Отсутствие ролевой модели
- **ВЫСОКИЙ**: Незащищенные API endpoints

## 🏗️ АРХИТЕКТУРНОЕ РЕШЕНИЕ

### Принципы безопасности
1. **Defense in Depth** - многоуровневая защита
2. **Principle of Least Privilege** - минимальные необходимые права
3. **Zero Trust Architecture** - проверка каждого запроса
4. **Secure by Default** - безопасность по умолчанию

### Ролевая модель

```mermaid
graph TB
    subgraph "Иерархия ролей"
        Owner[👑 OWNER<br/>Владелец системы]
        Admin[🛡️ ADMIN<br/>Администратор]
        User[👤 USER<br/>Обычный пользователь]
    end
    
    subgraph "Права доступа"
        OwnerPerms[• Управление админами<br/>• Системные настройки<br/>• Полный доступ к данным<br/>• Аудит безопасности]
        AdminPerms[• Управление пользователями<br/>• Создание заданий<br/>• Модерация контента<br/>• Статистика]
        UserPerms[• Личный дашборд<br/>• Просмотр рейтинга<br/>• Участие в заданиях]
    end
    
    Owner --> OwnerPerms
    Admin --> AdminPerms
    User --> UserPerms
    
    Owner -.-> Admin
    Admin -.-> User
```

### Схема базы данных

```sql
-- Роли системы
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    level INTEGER NOT NULL, -- 1=User, 2=Admin, 3=Owner
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Связь пользователей с ролями
CREATE TABLE user_roles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by INTEGER REFERENCES users(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, role_id)
);

-- Сессии пользователей
CREATE TABLE user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    refresh_token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT TRUE
);

-- Аудит действий
CREATE TABLE audit_log (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id INTEGER,
    details JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Права доступа (опционально для гибкости)
CREATE TABLE permissions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    resource VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL
);

-- Связь ролей с правами
CREATE TABLE role_permissions (
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);
```

### Архитектура аутентификации

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as Auth API
    participant DB as Database
    participant R as Resource API
    
    U->>F: Вход в систему
    F->>A: POST /auth/login {telegram_id}
    A->>DB: Проверка пользователя
    DB-->>A: Данные пользователя + роли
    A->>A: Генерация JWT + Refresh токенов
    A->>DB: Сохранение сессии
    A-->>F: {access_token, refresh_token, user, roles}
    F->>F: Сохранение токенов
    
    Note over F,R: Защищенные запросы
    F->>R: GET /api/users (Authorization: Bearer token)
    R->>R: Проверка JWT
    R->>R: Проверка прав доступа
    R->>DB: Выполнение запроса
    DB-->>R: Данные
    R-->>F: Ответ
```

### Middleware архитектура

```javascript
// Цепочка middleware для защищенных маршрутов
app.use('/api', [
    corsMiddleware,           // CORS политики
    rateLimitMiddleware,     // Ограничение запросов
    authMiddleware,          // Проверка JWT
    roleMiddleware,          // Проверка ролей
    auditMiddleware          // Логирование действий
]);
```

### Frontend архитектура

```mermaid
graph TB
    subgraph "Контексты"
        AuthContext[AuthContext<br/>Управление аутентификацией]
        RoleContext[RoleContext<br/>Управление ролями]
    end
    
    subgraph "Компоненты защиты"
        ProtectedRoute[ProtectedRoute<br/>Защищенные маршруты]
        RoleGuard[RoleGuard<br/>Проверка ролей]
        PermissionGuard[PermissionGuard<br/>Проверка прав]
    end
    
    subgraph "Страницы по ролям"
        LoginPage[Страница входа]
        OwnerDashboard[Дашборд владельца]
        AdminDashboard[Админ дашборд]
        UserDashboard[Пользовательский дашборд]
    end
    
    AuthContext --> ProtectedRoute
    RoleContext --> RoleGuard
    ProtectedRoute --> RoleGuard
    RoleGuard --> PermissionGuard
    
    ProtectedRoute --> OwnerDashboard
    ProtectedRoute --> AdminDashboard
    ProtectedRoute --> UserDashboard
```

## 🔐 ДЕТАЛЬНАЯ СПЕЦИФИКАЦИЯ РОЛЕЙ

### OWNER (Владелец)
**Уровень доступа**: 3 (максимальный)
**Возможности**:
- Назначение/удаление администраторов
- Доступ к системным настройкам
- Просмотр аудита безопасности
- Управление ролями пользователей
- Полный доступ к статистике
- Резервное копирование данных

**Ограничения**:
- Только один владелец в системе
- Не может удалить сам себя
- Требует подтверждение критических действий

### ADMIN (Администратор)
**Уровень доступа**: 2
**Возможности**:
- Управление пользователями (блокировка/разблокировка)
- Создание и редактирование заданий
- Модерация контента
- Начисление баллов
- Просмотр статистики
- Управление запрещенными словами

**Ограничения**:
- Не может управлять другими админами
- Не может изменять системные настройки
- Не может назначать роли

### USER (Пользователь)
**Уровень доступа**: 1 (базовый)
**Возможности**:
- Просмотр личного дашборда
- Просмотр своих баллов и заданий
- Просмотр турнирной таблицы
- Просмотр своей позиции в рейтинге

**Ограничения**:
- Только чтение собственных данных
- Нет доступа к административным функциям
- Нет доступа к данным других пользователей

## 🛡️ БЕЗОПАСНОСТЬ РЕАЛИЗАЦИИ

### JWT Токены
```javascript
// Структура JWT payload
{
  "sub": "user_id",
  "telegram_id": "123456789",
  "roles": ["admin"],
  "permissions": ["users:read", "challenges:write"],
  "session_id": "uuid",
  "iat": 1699123456,
  "exp": 1699127056
}
```

### Refresh Token Strategy
- Access Token: 15 минут (короткий срок жизни)
- Refresh Token: 7 дней (для обновления)
- Автоматическое обновление токенов
- Отзыв токенов при подозрительной активности

### Rate Limiting
```javascript
// Ограничения по эндпоинтам
const rateLimits = {
  '/auth/login': '5 requests per 15 minutes',
  '/api/users': '100 requests per hour',
  '/api/admin/*': '200 requests per hour'
};
```

## 📊 МОНИТОРИНГ И АУДИТ

### Логируемые события
- Все попытки входа (успешные/неуспешные)
- Изменения ролей пользователей
- Административные действия
- Подозрительная активность
- Ошибки авторизации

### Метрики безопасности
- Количество неудачных попыток входа
- Активные сессии по ролям
- Частота использования административных функций
- Время отклика системы авторизации

## 🚀 ПЛАН ВНЕДРЕНИЯ

### Фаза 1: Базовая безопасность
1. Создание схемы БД для ролей
2. Реализация JWT аутентификации
3. Базовый middleware авторизации

### Фаза 2: Ролевая модель
1. Реализация ролей Owner/Admin/User
2. Защита API endpoints
3. Frontend компоненты авторизации

### Фаза 3: Персонализация
1. Дашборды по ролям
2. Система управления ролями
3. Аудит и мониторинг

### Фаза 4: Усиление безопасности
1. Двухфакторная аутентификация
2. Продвинутый аудит
3. Автоматическое обнаружение угроз

## ⚠️ КРИТИЧЕСКИЕ ТРЕБОВАНИЯ

1. **Немедленная реализация** - система открыта для атак
2. **HTTPS обязательно** - никаких HTTP соединений
3. **Валидация на всех уровнях** - не доверять клиенту
4. **Принцип минимальных прав** - только необходимые разрешения
5. **Регулярные аудиты безопасности** - проверка уязвимостей

Эта архитектура обеспечивает надежную защиту при сохранении удобства использования.