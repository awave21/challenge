# Архитектура API безопасности

## 🚨 КРИТИЧЕСКИЙ АНАЛИЗ ТЕКУЩИХ API

### Анализ [`server/routes/users.js`](server/routes/users.js)
**КАТАСТРОФИЧЕСКИЕ УЯЗВИМОСТИ**:
- Полное отсутствие аутентификации
- Любой может получить список всех пользователей
- Прямое изменение баллов без авторизации
- Блокировка пользователей без проверки прав
- Отсутствие аудита критических операций

**Пример уязвимости**:
```javascript
// ТЕКУЩИЙ КОД - КРИТИЧЕСКАЯ УЯЗВИМОСТЬ
router.post('/:id/block', validateUser.id, async (req, res, next) => {
  // ЛЮБОЙ может заблокировать ЛЮБОГО пользователя!
  const result = await query(/* блокировка пользователя */);
});
```

## 🛡️ АРХИТЕКТУРА ЗАЩИЩЕННОГО API

### Middleware цепочка
```mermaid
graph LR
    Request[HTTP Request] --> CORS[CORS Policy]
    CORS --> Rate[Rate Limiting]
    Rate --> Auth[JWT Authentication]
    Auth --> Role[Role Authorization]
    Role --> Perm[Permission Check]
    Perm --> Audit[Audit Logging]
    Audit --> Handler[Route Handler]
    Handler --> Response[HTTP Response]
    
    Auth -.->|401| Reject1[Unauthorized]
    Role -.->|403| Reject2[Forbidden]
    Perm -.->|403| Reject3[Insufficient Rights]
```

### Структура защищенных endpoints

#### 1. Аутентификация
```javascript
// POST /auth/login - Вход в систему
{
  "telegram_id": "123456789",
  "username": "user123", // опционально
  "first_name": "John"
}

// Response
{
  "success": true,
  "data": {
    "access_token": "eyJ...",
    "refresh_token": "eyJ...",
    "expires_in": 900,
    "user": {
      "id": 1,
      "telegram_id": "123456789",
      "roles": ["user"],
      "permissions": ["challenges:read"]
    }
  }
}
```

#### 2. Обновление токенов
```javascript
// POST /auth/refresh
{
  "refresh_token": "eyJ..."
}

// Response - новые токены
```

#### 3. Выход из системы
```javascript
// POST /auth/logout
// Отзыв всех токенов пользователя
```

### Защищенные пользовательские endpoints

#### Для роли USER
```javascript
// GET /api/user/profile - Личный профиль
// Доступ: только к своим данным
router.get('/profile', 
  authMiddleware,
  roleMiddleware(['user', 'admin', 'owner']),
  getUserProfile
);

// GET /api/user/submissions - Свои отчеты
// Доступ: только к своим отчетам
router.get('/submissions',
  authMiddleware,
  roleMiddleware(['user', 'admin', 'owner']),
  getUserSubmissions
);

// GET /api/user/leaderboard - Рейтинг
// Доступ: публичные данные рейтинга
router.get('/leaderboard',
  authMiddleware,
  roleMiddleware(['user', 'admin', 'owner']),
  getLeaderboard
);
```

#### Для роли ADMIN
```javascript
// GET /api/admin/users - Управление пользователями
router.get('/users',
  authMiddleware,
  roleMiddleware(['admin', 'owner']),
  permissionMiddleware('users:read'),
  auditMiddleware('users:list'),
  getAllUsers
);

// POST /api/admin/users/:id/block - Блокировка
router.post('/users/:id/block',
  authMiddleware,
  roleMiddleware(['admin', 'owner']),
  permissionMiddleware('users:write'),
  auditMiddleware('users:block'),
  blockUser
);

// POST /api/admin/challenges - Создание заданий
router.post('/challenges',
  authMiddleware,
  roleMiddleware(['admin', 'owner']),
  permissionMiddleware('challenges:write'),
  auditMiddleware('challenges:create'),
  createChallenge
);
```

#### Для роли OWNER
```javascript
// POST /api/owner/users/:id/promote - Назначение админа
router.post('/users/:id/promote',
  authMiddleware,
  roleMiddleware(['owner']),
  permissionMiddleware('admin:roles'),
  auditMiddleware('roles:assign'),
  promoteToAdmin
);

// GET /api/owner/audit - Аудит системы
router.get('/audit',
  authMiddleware,
  roleMiddleware(['owner']),
  permissionMiddleware('admin:audit'),
  getAuditLog
);

// POST /api/owner/settings - Системные настройки
router.post('/settings',
  authMiddleware,
  roleMiddleware(['owner']),
  permissionMiddleware('admin:settings'),
  auditMiddleware('settings:update'),
  updateSystemSettings
);
```

## 🔐 MIDDLEWARE СПЕЦИФИКАЦИИ

### 1. Authentication Middleware
```javascript
// server/middleware/auth.js
const authMiddleware = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Access token required'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const session = await validateSession(decoded.session_id);
    
    if (!session || !session.is_active) {
      return res.status(401).json({
        error: 'Unauthorized', 
        message: 'Invalid or expired session'
      });
    }

    // Обновление времени последнего использования
    await updateSessionActivity(session.id);
    
    req.user = decoded;
    req.session = session;
    next();
  } catch (error) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid token'
    });
  }
};
```

### 2. Role Middleware
```javascript
// server/middleware/roles.js
const roleMiddleware = (allowedRoles) => {
  return async (req, res, next) => {
    try {
      const userRoles = await getUserRoles(req.user.sub);
      const hasRole = userRoles.some(role => 
        allowedRoles.includes(role.name)
      );

      if (!hasRole) {
        await logSecurityEvent('access_denied', {
          user_id: req.user.sub,
          required_roles: allowedRoles,
          user_roles: userRoles.map(r => r.name)
        });

        return res.status(403).json({
          error: 'Forbidden',
          message: 'Insufficient privileges'
        });
      }

      req.userRoles = userRoles;
      next();
    } catch (error) {
      next(error);
    }
  };
};
```

### 3. Permission Middleware
```javascript
// server/middleware/permissions.js
const permissionMiddleware = (requiredPermission) => {
  return async (req, res, next) => {
    try {
      const hasPermission = await checkUserPermission(
        req.user.sub, 
        requiredPermission
      );

      if (!hasPermission) {
        await logSecurityEvent('permission_denied', {
          user_id: req.user.sub,
          required_permission: requiredPermission
        });

        return res.status(403).json({
          error: 'Forbidden',
          message: `Permission '${requiredPermission}' required`
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
```

### 4. Audit Middleware
```javascript
// server/middleware/audit.js
const auditMiddleware = (action) => {
  return (req, res, next) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      // Логирование после выполнения операции
      logAuditEvent({
        user_id: req.user.sub,
        session_id: req.session.id,
        action: action,
        resource_type: req.route.path.split('/')[1],
        resource_id: req.params.id,
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
        success: res.statusCode < 400,
        response_code: res.statusCode
      });

      originalSend.call(this, data);
    };

    next();
  };
};
```

## 🔒 БЕЗОПАСНЫЕ ОПЕРАЦИИ

### Проверка владения ресурсом
```javascript
const checkResourceOwnership = async (req, res, next) => {
  const { id } = req.params;
  const userId = req.user.sub;
  const userLevel = Math.max(...req.userRoles.map(r => r.level));

  // Админы и владельцы могут работать с любыми ресурсами
  if (userLevel >= 2) {
    return next();
  }

  // Обычные пользователи только со своими ресурсами
  const resource = await getResourceById(id);
  if (resource.user_id !== userId) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Access denied to this resource'
    });
  }

  next();
};
```

### Валидация данных с учетом ролей
```javascript
const validateUserUpdate = (req, res, next) => {
  const { body } = req;
  const userLevel = Math.max(...req.userRoles.map(r => r.level));

  // Обычные пользователи не могут изменять критические поля
  if (userLevel < 2) {
    delete body.points;
    delete body.is_blocked;
    delete body.roles;
  }

  // Только владельцы могут назначать роли
  if (userLevel < 3 && body.roles) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Role assignment not allowed'
    });
  }

  next();
};
```

## 📊 МОНИТОРИНГ БЕЗОПАСНОСТИ

### Метрики для отслеживания
```javascript
const securityMetrics = {
  // Попытки входа
  login_attempts: 'counter',
  failed_logins: 'counter',
  successful_logins: 'counter',
  
  // Сессии
  active_sessions: 'gauge',
  expired_sessions: 'counter',
  revoked_sessions: 'counter',
  
  // Авторизация
  authorization_failures: 'counter',
  permission_denials: 'counter',
  
  // Подозрительная активность
  suspicious_requests: 'counter',
  rate_limit_hits: 'counter'
};
```

### Автоматические блокировки
```javascript
const securityAutomation = {
  // Блокировка после неудачных попыток
  maxFailedAttempts: 5,
  lockoutDuration: '15m',
  
  // Отзыв сессий при подозрительной активности
  suspiciousPatterns: [
    'multiple_ips_same_session',
    'rapid_permission_requests',
    'unusual_access_patterns'
  ],
  
  // Автоматические уведомления
  alertThresholds: {
    failed_logins: 10,
    permission_denials: 5,
    suspicious_requests: 3
  }
};
```

## ⚠️ КРИТИЧЕСКИЕ ТРЕБОВАНИЯ

1. **Немедленная реализация** - каждый день без защиты = риск компрометации
2. **Тестирование на изолированной среде** - перед продакшеном
3. **Постепенное внедрение** - сначала новые endpoints, затем миграция старых
4. **Мониторинг производительности** - middleware добавляет накладные расходы
5. **Документирование изменений** - для команды и аудита

Эта архитектура API обеспечивает надежную защиту при сохранении производительности и удобства разработки.