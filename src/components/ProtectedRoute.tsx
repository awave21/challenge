import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Loader2, Shield, AlertTriangle } from 'lucide-react';
import type { AuthUser } from '../types/auth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: string[];
  requiredPermissions?: string[];
  minRoleLevel?: number;
  fallbackPath?: string;
  showUnauthorized?: boolean;
}

export function ProtectedRoute({
  children,
  requiredRoles = [],
  requiredPermissions = [],
  minRoleLevel,
  fallbackPath = '/login',
  showUnauthorized = true
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  // Показываем загрузку во время инициализации
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mx-auto" />
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Проверка авторизации...
          </p>
        </div>
      </div>
    );
  }

  // Перенаправляем на страницу входа если не авторизован
  if (!isAuthenticated || !user) {
    return <Navigate to={fallbackPath} state={{ from: location }} replace />;
  }

  // Проверяем права доступа
  const hasAccess = checkAccess(user, {
    requiredRoles,
    requiredPermissions,
    minRoleLevel
  });

  if (!hasAccess) {
    if (showUnauthorized) {
      return <UnauthorizedPage />;
    }
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

// Функция проверки доступа с восстановленной ролевой системой
function checkAccess(
  user: AuthUser,
  requirements: {
    requiredRoles: string[];
    requiredPermissions: string[];
    minRoleLevel?: number;
  }
): boolean {
  // Проверяем роли пользователя
  if (requirements.requiredRoles.length > 0) {
    const userRole = user.role || 'user';
    const hasRequiredRole = requirements.requiredRoles.includes(userRole);
    
    // Особая логика для иерархии ролей
    if (!hasRequiredRole) {
      // Owner имеет доступ ко всем ролям
      if (userRole === 'owner') {
        return true;
      }
      // Admin имеет доступ к user ролям
      if (userRole === 'admin' && requirements.requiredRoles.includes('user')) {
        return true;
      }
      return false;
    }
  }

  // Проверяем минимальный уровень роли
  if (requirements.minRoleLevel !== undefined) {
    const userLevel = getRoleLevel(user.role || 'user');
    if (userLevel < requirements.minRoleLevel) {
      return false;
    }
  }

  return true;
}

// Компонент для отображения ошибки доступа
function UnauthorizedPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="max-w-md w-full text-center">
        <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-8">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 dark:bg-red-900/20">
            <Shield className="h-6 w-6 text-red-600 dark:text-red-400" />
          </div>
          
          <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">
            Доступ запрещен
          </h3>
          
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            У вас недостаточно прав для просмотра этой страницы.
          </p>

          {user && (
            <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-700 rounded-md">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Пользователь: {user.first_name} {user.last_name}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Telegram ID: {user.telegram_id}
              </p>
            </div>
          )}

          <div className="mt-6">
            <button
              onClick={() => window.history.back()}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-indigo-600 bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-900/20 dark:text-indigo-400 dark:hover:bg-indigo-900/30 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Вернуться назад
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Специализированные компоненты для разных уровней доступа
export function OwnerRoute({ children, ...props }: Omit<ProtectedRouteProps, 'requiredRoles'>) {
  return (
    <ProtectedRoute requiredRoles={['owner']} {...props}>
      {children}
    </ProtectedRoute>
  );
}

export function AdminRoute({ children, ...props }: Omit<ProtectedRouteProps, 'requiredRoles'>) {
  return (
    <ProtectedRoute requiredRoles={['admin', 'owner']} {...props}>
      {children}
    </ProtectedRoute>
  );
}

export function UserRoute({ children, ...props }: Omit<ProtectedRouteProps, 'requiredRoles'>) {
  return (
    <ProtectedRoute requiredRoles={['user', 'admin', 'owner']} {...props}>
      {children}
    </ProtectedRoute>
  );
}

// HOC для защиты компонентов
export function withAuth<P extends object>(
  Component: React.ComponentType<P>,
  requirements?: {
    requiredRoles?: string[];
    requiredPermissions?: string[];
    minRoleLevel?: number;
  }
) {
  return function AuthenticatedComponent(props: P) {
    return (
      <ProtectedRoute
        requiredRoles={requirements?.requiredRoles}
        requiredPermissions={requirements?.requiredPermissions}
        minRoleLevel={requirements?.minRoleLevel}
      >
        <Component {...props} />
      </ProtectedRoute>
    );
  };
}

// Hook для условного рендеринга с восстановленной ролевой системой
export function useConditionalRender() {
  const { user } = useAuth();

  return {
    renderForRole: (role: string, component: React.ReactNode) => {
      if (!user) return null;
      const userRole = user.role || 'user';
      
      // Проверяем точное совпадение роли или иерархию
      if (userRole === role) return component;
      if (userRole === 'owner') return component; // Owner видит все
      if (userRole === 'admin' && role === 'user') return component; // Admin видит user контент
      
      return null;
    },
    
    renderForPermission: (permission: string, component: React.ReactNode) => {
      return user ? component : null; // Упрощенная проверка разрешений
    },
    
    renderForLevel: (minLevel: number, component: React.ReactNode) => {
      if (!user) return null;
      const userLevel = getRoleLevel(user.role || 'user');
      return userLevel >= minLevel ? component : null;
    },
    
    renderForOwner: (component: React.ReactNode) => {
      if (!user) return null;
      return user.role === 'owner' ? component : null;
    },
    
    renderForAdmin: (component: React.ReactNode) => {
      if (!user) return null;
      const userRole = user.role || 'user';
      return (userRole === 'admin' || userRole === 'owner') ? component : null;
    }
  };
}

// Утилита для получения уровня роли
function getRoleLevel(roleName: string): number {
  const roleLevels: Record<string, number> = {
    'user': 1,
    'admin': 2,
    'owner': 3
  };
  return roleLevels[roleName] || 0;
}

// Компонент для отображения предупреждения о недостаточных правах
export function AccessWarning({ 
  message = "Недостаточно прав для выполнения этого действия",
  className = ""
}: { 
  message?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-center space-x-2 text-amber-600 dark:text-amber-400 ${className}`}>
      <AlertTriangle className="h-4 w-4" />
      <span className="text-sm">{message}</span>
    </div>
  );
}