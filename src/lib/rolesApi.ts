import httpClient from './httpClient';

// API Response типы для управления ролями
interface RoleAssignmentResponse {
  success: boolean;
  message: string;
  data: {
    assignment: {
      id: number;
      user_id: number;
      role_id: number;
      assigned_by: number;
      assigned_at: string;
      expires_at: string | null;
      is_active: boolean;
    };
    user: {
      id: number;
      telegram_id: number;
      username: string | null;
      first_name: string;
      last_name: string | null;
    };
    role: {
      name: string;
      level: number;
    };
  };
}

interface RoleRevocationResponse {
  success: boolean;
  message: string;
  data: {
    revocation: {
      id: number;
      user_id: number;
      role_id: number;
      revoked_by: number;
      revoked_at: string;
      is_active: boolean;
    };
    user: {
      id: number;
      telegram_id: number;
      username: string | null;
      first_name: string;
      last_name: string | null;
    };
    role: {
      name: string;
      level: number;
    };
  };
}

interface UsersListResponse {
  success: boolean;
  data: {
    users: Array<{
      id: number;
      telegram_id: number;
      username: string | null;
      first_name: string;
      last_name: string | null;
      email: string | null;
      points: number;
      is_verified: boolean;
      is_blocked: boolean;
      joined_at: string;
      last_login_at: string | null;
      last_activity: string | null;
      roles: Array<{
        name: string;
        level: number;
        assigned_at: string;
        assigned_by: number | null;
        expires_at: string | null;
      }>;
      max_role_level: number;
    }>;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
  };
}

interface AvailableRolesResponse {
  success: boolean;
  data: {
    roles: Array<{
      id: number;
      name: string;
      level: number;
      description: string | null;
      is_active: boolean;
    }>;
  };
}

interface BootstrapOwnerResponse {
  success: boolean;
  message: string;
  data: {
    user: {
      id: number;
      telegram_id: number;
      username: string | null;
      first_name: string;
      last_name: string | null;
    };
    role: {
      name: string;
      level: number;
    };
  };
}

/**
 * API клиент для управления ролями пользователей
 * Предоставляет методы для назначения, отзыва ролей и управления пользователями
 * КРИТИЧЕСКИ ВАЖНО: Все методы требуют соответствующих прав доступа
 */
export class RolesApiClient {
  
  /**
   * Назначение роли пользователю
   * Доступно только для owner (назначение admin) и admin (назначение user)
   */
  async assignRole(userId: number, roleName: string, expiresAt?: string): Promise<RoleAssignmentResponse> {
    try {
      const response = await httpClient.post<RoleAssignmentResponse>('/roles/assign', {
        user_id: userId,
        role_name: roleName,
        expires_at: expiresAt || null
      });
      
      if (!response.success) {
        throw new Error(response.message || 'Ошибка назначения роли');
      }
      
      return response;
    } catch (error: any) {
      console.error('Role assignment error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Ошибка назначения роли');
    }
  }

  /**
   * Отзыв роли у пользователя
   * Доступно только для owner и admin
   */
  async revokeRole(userId: number, roleName: string): Promise<RoleRevocationResponse> {
    try {
      const response = await httpClient.post<RoleRevocationResponse>('/roles/revoke', {
        user_id: userId,
        role_name: roleName
      });
      
      if (!response.success) {
        throw new Error(response.message || 'Ошибка отзыва роли');
      }
      
      return response;
    } catch (error: any) {
      console.error('Role revocation error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Ошибка отзыва роли');
    }
  }

  /**
   * Получение списка пользователей с ролями
   * Доступно только для admin и owner
   */
  async getUsers(params?: {
    page?: number;
    limit?: number;
    search?: string;
    role_filter?: string;
  }): Promise<UsersListResponse> {
    try {
      const queryParams = new URLSearchParams();
      
      if (params?.page) queryParams.append('page', params.page.toString());
      if (params?.limit) queryParams.append('limit', params.limit.toString());
      if (params?.search) queryParams.append('search', params.search);
      if (params?.role_filter) queryParams.append('role_filter', params.role_filter);
      
      const url = `/roles/users${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
      const response = await httpClient.get<UsersListResponse>(url);
      
      if (!response.success) {
        throw new Error('Ошибка получения списка пользователей');
      }
      
      return response;
    } catch (error: any) {
      console.error('Get users error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Ошибка получения списка пользователей');
    }
  }

  /**
   * Получение доступных ролей
   * Доступно для всех авторизованных пользователей
   */
  async getAvailableRoles(): Promise<AvailableRolesResponse> {
    try {
      const response = await httpClient.get<AvailableRolesResponse>('/roles/available');
      
      if (!response.success) {
        throw new Error('Ошибка получения списка ролей');
      }
      
      return response;
    } catch (error: any) {
      console.error('Get available roles error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Ошибка получения списка ролей');
    }
  }

  /**
   * Bootstrap назначение первого владельца
   * КРИТИЧЕСКИЙ МЕТОД: Используется только ОДИН РАЗ для решения Bootstrap Problem
   * Требует секретный ключ из environment переменных
   */
  async bootstrapOwner(telegramId: number, secretKey: string): Promise<BootstrapOwnerResponse> {
    try {
      const response = await httpClient.post<BootstrapOwnerResponse>('/roles/bootstrap-owner', {
        telegram_id: telegramId,
        secret_key: secretKey
      });
      
      if (!response.success) {
        throw new Error(response.message || 'Ошибка назначения владельца');
      }
      
      return response;
    } catch (error: any) {
      console.error('Bootstrap owner error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Ошибка назначения владельца');
    }
  }
}

/**
 * Утилиты для работы с ролями
 */
export class RoleUtils {
  /**
   * Проверка возможности назначения роли
   */
  static canAssignRole(assignerRoles: string[], targetRole: string): boolean {
    // Owner может назначать любые роли
    if (assignerRoles.includes('owner')) {
      return true;
    }
    
    // Admin может назначать только роль user
    if (assignerRoles.includes('admin') && targetRole === 'user') {
      return true;
    }
    
    return false;
  }

  /**
   * Проверка возможности отзыва роли
   */
  static canRevokeRole(revokerRoles: string[], targetRole: string): boolean {
    // Owner может отзывать любые роли
    if (revokerRoles.includes('owner')) {
      return true;
    }
    
    // Admin может отзывать только роль user
    if (revokerRoles.includes('admin') && targetRole === 'user') {
      return true;
    }
    
    return false;
  }

  /**
   * Получение цвета роли для UI
   */
  static getRoleColor(roleName: string): string {
    switch (roleName) {
      case 'owner':
        return 'text-red-600 bg-red-100 dark:bg-red-900/20 dark:text-red-400';
      case 'admin':
        return 'text-purple-600 bg-purple-100 dark:bg-purple-900/20 dark:text-purple-400';
      case 'user':
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-900/20 dark:text-gray-400';
    }
  }

  /**
   * Получение иконки роли
   */
  static getRoleIcon(roleName: string): string {
    switch (roleName) {
      case 'owner':
        return '👑';
      case 'admin':
        return '🛡️';
      case 'user':
        return '👤';
      default:
        return '❓';
    }
  }

  /**
   * Получение описания роли
   */
  static getRoleDescription(roleName: string): string {
    switch (roleName) {
      case 'owner':
        return 'Полный контроль над системой, может назначать администраторов';
      case 'admin':
        return 'Управление пользователями и контентом, может назначать роли user';
      case 'user':
        return 'Обычный пользователь с доступом к личному дашборду';
      default:
        return 'Неизвестная роль';
    }
  }

  /**
   * Сортировка ролей по уровню (от высшего к низшему)
   */
  static sortRolesByLevel(roles: Array<{ name: string; level: number }>): Array<{ name: string; level: number }> {
    return roles.sort((a, b) => b.level - a.level);
  }

  /**
   * Форматирование даты назначения роли
   */
  static formatAssignmentDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Проверка истечения роли
   */
  static isRoleExpired(expiresAt: string | null): boolean {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  }

  /**
   * Получение времени до истечения роли
   */
  static getTimeUntilExpiration(expiresAt: string | null): string | null {
    if (!expiresAt) return null;
    
    const now = new Date();
    const expiration = new Date(expiresAt);
    const diff = expiration.getTime() - now.getTime();
    
    if (diff <= 0) return 'Истекла';
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (days > 0) {
      return `${days} дн. ${hours} ч.`;
    } else {
      return `${hours} ч.`;
    }
  }
}

// Singleton экземпляр
export const rolesApi = new RolesApiClient();