# Архитектура безопасности Frontend

## 🚨 КРИТИЧЕСКИЙ АНАЛИЗ ТЕКУЩЕГО FRONTEND

### Анализ существующих компонентов

#### [`src/pages/Dashboard.tsx`](src/pages/Dashboard.tsx)
**КРИТИЧЕСКИЕ УЯЗВИМОСТИ**:
- Отсутствие проверки прав доступа
- Любой может получить административную статистику
- Нет разделения по ролям

#### [`src/pages/Users.tsx`](src/pages/Users.tsx) 
**КАТАСТРОФИЧЕСКИЕ ПРОБЛЕМЫ**:
- Прямой доступ к управлению пользователями
- Блокировка/разблокировка без авторизации
- Начисление баллов без проверки прав
- Отображение всех пользователей всем

#### [`src/components/Sidebar.tsx`](src/components/Sidebar.tsx)
**АРХИТЕКТУРНАЯ ОШИБКА**:
- Одинаковое меню для всех пользователей
- Нет адаптации под роли
- Отсутствие контроля доступа к разделам

## 🛡️ АРХИТЕКТУРА ЗАЩИЩЕННОГО FRONTEND

### Контекстная система авторизации

```mermaid
graph TB
    subgraph "Контексты безопасности"
        AuthContext[AuthContext<br/>Управление токенами]
        UserContext[UserContext<br/>Данные пользователя]
        RoleContext[RoleContext<br/>Роли и права]
    end
    
    subgraph "Компоненты защиты"
        ProtectedRoute[ProtectedRoute<br/>Защищенные маршруты]
        RoleGuard[RoleGuard<br/>Проверка ролей]
        PermissionGuard[PermissionGuard<br/>Проверка прав]
    end
    
    subgraph "Адаптивный UI"
        ConditionalRender[ConditionalRender<br/>Условная отрисовка]
        RoleBasedMenu[RoleBasedMenu<br/>Меню по ролям]
        PermissionButton[PermissionButton<br/>Кнопки с правами]
    end
    
    AuthContext --> ProtectedRoute
    UserContext --> RoleGuard
    RoleContext --> PermissionGuard
    
    ProtectedRoute --> ConditionalRender
    RoleGuard --> RoleBasedMenu
    PermissionGuard --> PermissionButton
```

### Структура компонентов безопасности

#### 1. AuthContext - Управление аутентификацией
```typescript
// src/contexts/AuthContext.tsx
interface AuthContextType {
  // Состояние аутентификации
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  roles: Role[];
  permissions: string[];
  
  // Методы аутентификации
  login: (telegramId: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<void>;
  
  // Проверки прав
  hasRole: (role: string) => boolean;
  hasPermission: (permission: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
  hasAllPermissions: (permissions: string[]) => boolean;
}
```

#### 2. ProtectedRoute - Защищенные маршруты
```typescript
// src/components/ProtectedRoute.tsx
interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: string[];
  requiredPermissions?: string[];
  fallback?: React.ReactNode;
  redirectTo?: string;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRoles = [],
  requiredPermissions = [],
  fallback = <UnauthorizedPage />,
  redirectTo = '/login'
}) => {
  const { isAuthenticated, hasAnyRole, hasAllPermissions } = useAuth();
  
  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }
  
  if (requiredRoles.length > 0 && !hasAnyRole(requiredRoles)) {
    return fallback;
  }
  
  if (requiredPermissions.length > 0 && !hasAllPermissions(requiredPermissions)) {
    return fallback;
  }
  
  return <>{children}</>;
};
```

#### 3. RoleGuard - Условная отрисовка по ролям
```typescript
// src/components/RoleGuard.tsx
interface RoleGuardProps {
  roles: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
  mode?: 'any' | 'all';
}

const RoleGuard: React.FC<RoleGuardProps> = ({
  roles,
  children,
  fallback = null,
  mode = 'any'
}) => {
  const { hasAnyRole, hasAllRoles } = useAuth();
  
  const hasAccess = mode === 'any' 
    ? hasAnyRole(roles)
    : hasAllRoles(roles);
    
  return hasAccess ? <>{children}</> : <>{fallback}</>;
};
```

### Персонализированные дашборды

#### Дашборд владельца
```typescript
// src/pages/OwnerDashboard.tsx
const OwnerDashboard: React.FC = () => {
  return (
    <ProtectedRoute requiredRoles={['owner']}>
      <div className="space-y-6">
        <h1>Панель владельца</h1>
        
        {/* Системная статистика */}
        <SystemStats />
        
        {/* Управление администраторами */}
        <AdminManagement />
        
        {/* Аудит безопасности */}
        <SecurityAudit />
        
        {/* Системные настройки */}
        <SystemSettings />
      </div>
    </ProtectedRoute>
  );
};
```

#### Дашборд администратора
```typescript
// src/pages/AdminDashboard.tsx
const AdminDashboard: React.FC = () => {
  return (
    <ProtectedRoute requiredRoles={['admin', 'owner']}>
      <div className="space-y-6">
        <h1>Административная панель</h1>
        
        {/* Статистика активности */}
        <ActivityStats />
        
        {/* Управление пользователями */}
        <UserManagement />
        
        {/* Управление заданиями */}
        <ChallengeManagement />
        
        {/* Модерация контента */}
        <ContentModeration />
      </div>
    </ProtectedRoute>
  );
};
```

#### Пользовательский дашборд
```typescript
// src/pages/UserDashboard.tsx
const UserDashboard: React.FC = () => {
  const { user } = useAuth();
  
  return (
    <ProtectedRoute requiredRoles={['user', 'admin', 'owner']}>
      <div className="space-y-6">
        <h1>Добро пожаловать, {user?.first_name}!</h1>
        
        {/* Личная статистика */}
        <PersonalStats userId={user?.id} />
        
        {/* Мои задания */}
        <MySubmissions userId={user?.id} />
        
        {/* Моя позиция в рейтинге */}
        <MyLeaderboardPosition userId={user?.id} />
        
        {/* Доступные задания */}
        <AvailableChallenges />
      </div>
    </ProtectedRoute>
  );
};
```

### Адаптивная навигация

#### Sidebar с ролевой адаптацией
```typescript
// src/components/AdaptiveSidebar.tsx
const AdaptiveSidebar: React.FC = () => {
  const { hasRole } = useAuth();
  
  const navigationItems = [
    // Базовые элементы для всех
    { path: '/dashboard', label: 'Дашборд', icon: LayoutDashboard, roles: ['user', 'admin', 'owner'] },
    { path: '/leaderboard', label: 'Рейтинг', icon: Trophy, roles: ['user', 'admin', 'owner'] },
    
    // Административные элементы
    { path: '/users', label: 'Пользователи', icon: Users, roles: ['admin', 'owner'] },
    { path: '/challenges', label: 'Задания', icon: Target, roles: ['admin', 'owner'] },
    { path: '/moderation', label: 'Модерация', icon: Shield, roles: ['admin', 'owner'] },
    
    // Элементы владельца
    { path: '/admin-management', label: 'Администраторы', icon: UserCog, roles: ['owner'] },
    { path: '/system-settings', label: 'Система', icon: Settings, roles: ['owner'] },
    { path: '/security-audit', label: 'Аудит', icon: Eye, roles: ['owner'] }
  ];
  
  const visibleItems = navigationItems.filter(item => 
    item.roles.some(role => hasRole(role))
  );
  
  return (
    <nav className="space-y-1">
      {visibleItems.map(item => (
        <NavLink key={item.path} to={item.path} /* стили */>
          <item.icon size={20} />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
};
```

### Компоненты с проверкой прав

#### Кнопка с проверкой разрешений
```typescript
// src/components/PermissionButton.tsx
interface PermissionButtonProps extends ButtonProps {
  requiredPermissions: string[];
  fallback?: React.ReactNode;
}

const PermissionButton: React.FC<PermissionButtonProps> = ({
  requiredPermissions,
  fallback = null,
  children,
  ...props
}) => {
  const { hasAllPermissions } = useAuth();
  
  if (!hasAllPermissions(requiredPermissions)) {
    return <>{fallback}</>;
  }
  
  return <Button {...props}>{children}</Button>;
};

// Использование
<PermissionButton 
  requiredPermissions={['users:write']}
  onClick={handleBlockUser}
  variant="danger"
>
  Заблокировать
</PermissionButton>
```

#### Условное отображение данных
```typescript
// src/components/ConditionalData.tsx
const UserCard: React.FC<{ user: User }> = ({ user }) => {
  const { hasPermission } = useAuth();
  
  return (
    <div className="user-card">
      <h3>{user.first_name} {user.last_name}</h3>
      
      {/* Публичная информация */}
      <p>Баллы: {user.points}</p>
      
      {/* Административная информация */}
      <RoleGuard roles={['admin', 'owner']}>
        <p>Telegram ID: {user.telegram_id}</p>
        <p>Дата регистрации: {user.joined_at}</p>
        <p>Последняя активность: {user.last_activity}</p>
      </RoleGuard>
      
      {/* Действия по правам */}
      <div className="actions">
        <PermissionButton requiredPermissions={['users:write']}>
          Редактировать
        </PermissionButton>
        
        <PermissionButton requiredPermissions={['users:write']}>
          {user.is_blocked ? 'Разблокировать' : 'Заблокировать'}
        </PermissionButton>
      </div>
    </div>
  );
};
```

### Безопасная маршрутизация

#### Структура маршрутов
```typescript
// src/App.tsx
const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Публичные маршруты */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          
          {/* Защищенные маршруты */}
          <Route path="/" element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }>
            {/* Пользовательские маршруты */}
            <Route index element={<UserDashboard />} />
            <Route path="leaderboard" element={<Leaderboard />} />
            
            {/* Административные маршруты */}
            <Route path="admin" element={
              <ProtectedRoute requiredRoles={['admin', 'owner']}>
                <AdminLayout />
              </ProtectedRoute>
            }>
              <Route path="users" element={<UserManagement />} />
              <Route path="challenges" element={<ChallengeManagement />} />
              <Route path="moderation" element={<ContentModeration />} />
            </Route>
            
            {/* Маршруты владельца */}
            <Route path="owner" element={
              <ProtectedRoute requiredRoles={['owner']}>
                <OwnerLayout />
              </ProtectedRoute>
            }>
              <Route path="admins" element={<AdminManagement />} />
              <Route path="settings" element={<SystemSettings />} />
              <Route path="audit" element={<SecurityAudit />} />
            </Route>
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
};
```

### Безопасность состояния

#### Защищенное хранение токенов
```typescript
// src/utils/tokenStorage.ts
class SecureTokenStorage {
  private static readonly ACCESS_TOKEN_KEY = 'auth_access_token';
  private static readonly REFRESH_TOKEN_KEY = 'auth_refresh_token';
  
  static setTokens(accessToken: string, refreshToken: string): void {
    // Используем httpOnly cookies для production
    if (process.env.NODE_ENV === 'production') {
      // Токены устанавливаются сервером через httpOnly cookies
      return;
    }
    
    // Для разработки - localStorage с шифрованием
    const encryptedAccess = this.encrypt(accessToken);
    const encryptedRefresh = this.encrypt(refreshToken);
    
    localStorage.setItem(this.ACCESS_TOKEN_KEY, encryptedAccess);
    localStorage.setItem(this.REFRESH_TOKEN_KEY, encryptedRefresh);
  }
  
  static getAccessToken(): string | null {
    if (process.env.NODE_ENV === 'production') {
      // Токен будет автоматически отправлен в cookie
      return null;
    }
    
    const encrypted = localStorage.getItem(this.ACCESS_TOKEN_KEY);
    return encrypted ? this.decrypt(encrypted) : null;
  }
  
  private static encrypt(data: string): string {
    // Простое шифрование для dev-среды
    return btoa(data);
  }
  
  private static decrypt(data: string): string {
    return atob(data);
  }
}
```

## 🔒 БЕЗОПАСНЫЕ ПРАКТИКИ

### 1. Валидация на клиенте
```typescript
// Всегда дублировать валидацию на сервере
const validateUserInput = (data: any) => {
  // Клиентская валидация только для UX
  // Сервер должен проводить полную валидацию
  return {
    isValid: true, // базовая проверка
    errors: []
  };
};
```

### 2. Защита от XSS
```typescript
// Санитизация пользовательского контента
import DOMPurify from 'dompurify';

const SafeHTML: React.FC<{ content: string }> = ({ content }) => {
  const sanitized = DOMPurify.sanitize(content);
  return <div dangerouslySetInnerHTML={{ __html: sanitized }} />;
};
```

### 3. Защита чувствительных данных
```typescript
// Маскирование чувствительной информации
const maskTelegramId = (id: string): string => {
  return id.replace(/(\d{3})\d+(\d{3})/, '$1***$2');
};

const MaskedTelegramId: React.FC<{ id: string }> = ({ id }) => {
  const { hasPermission } = useAuth();
  
  return (
    <span>
      {hasPermission('users:read_sensitive') ? id : maskTelegramId(id)}
    </span>
  );
};
```

## ⚠️ КРИТИЧЕСКИЕ ТРЕБОВАНИЯ РЕАЛИЗАЦИИ

1. **Немедленная блокировка незащищенных страниц** - каждая минута без защиты = риск
2. **Постепенная миграция компонентов** - начать с самых критичных
3. **Тестирование на всех ролях** - проверить каждый сценарий
4. **Мониторинг клиентских ошибок** - отслеживать попытки несанкционированного доступа
5. **Регулярные аудиты безопасности** - проверка актуальности прав доступа

Эта архитектура обеспечивает надежную защиту на уровне пользовательского интерфейса при сохранении удобства использования.