import httpClient from './httpClient';
import type { 
  AuthUser, 
  AuthTokens, 
  LoginCredentials,
  TelegramWebApp 
} from '../types/auth';

// API Response типы
interface LoginResponse {
  success: boolean;
  message: string;
  data: {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    token_type: string;
    user: AuthUser;
  };
}

interface RefreshResponse {
  success: boolean;
  message: string;
  data: {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    token_type: string;
  };
}

interface UserResponse {
  success: boolean;
  data: {
    user: AuthUser;
  };
}

interface LogoutResponse {
  success: boolean;
  message: string;
}

/**
 * API клиент для авторизации
 * Интегрируется с существующим backend auth API
 */
export class AuthApiClient {
  private static readonly TOKEN_KEY = 'auth_tokens';
  private static readonly USER_KEY = 'auth_user';

  /**
   * Вход в систему через Telegram данные
   * КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios для обхода interceptors
   */
  async login(credentials: LoginCredentials): Promise<{ user: AuthUser; tokens: AuthTokens }> {
    try {
      // КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios без interceptors
      const response = await httpClient['client'].post<LoginResponse>('/auth/login', credentials, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || 'Ошибка авторизации');
      }

      const { user, access_token, refresh_token, expires_in, token_type } = response.data.data;
      
      const tokens: AuthTokens = {
        access_token,
        refresh_token,
        expires_in,
        token_type
      };

      // Сохраняем токены и пользователя
      this.saveTokens(tokens);
      this.saveUser(user);

      return { user, tokens };
    } catch (error: any) {
      console.error('Login error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Ошибка входа в систему');
    }
  }

  /**
   * Нативная авторизация через Telegram Mini App initData
   * КРИТИЧЕСКИ ВАЖНО: Использует криптографическую валидацию на сервере
   * АРХИТЕКТУРНОЕ РЕШЕНИЕ: Прямой вызов axios с TMA заголовком
   */
  async telegramMiniAppLogin(initData: string, startParam?: string): Promise<{ user: AuthUser; tokens: AuthTokens }> {
    try {
      console.log('🔐 Starting Telegram Mini App login...');
      console.log('📊 initData length:', initData.length);
      console.log('🚀 startParam:', startParam);

      // Прямой вызов axios для обхода interceptors, которые исключают /auth/ endpoints
      const response = await httpClient['client'].post<LoginResponse>('/auth/telegram-miniapp', {
        initData,
        startParam
      }, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `TMA ${initData}`
        }
      });

      console.log('📥 Server response status:', response.status);
      const responseData = response.data;
      console.log('📦 Response data:', responseData);

      if (!responseData.success || !responseData.data) {
        const errorMessage = responseData.message || 'Ошибка авторизации через Telegram Mini App';
        console.error('❌ Server returned error:', errorMessage);
        throw new Error(errorMessage);
      }

      const { user, access_token, refresh_token, expires_in, token_type } = responseData.data;

      const tokens: AuthTokens = {
        access_token,
        refresh_token,
        expires_in,
        token_type
      };

      console.log('✅ Login successful, saving tokens and user data');
      // Сохраняем токены и пользователя
      this.saveTokens(tokens);
      this.saveUser(user);

      return { user, tokens };
    } catch (error: any) {
      console.error('❌ Telegram Mini App login error:', error);
      console.error('❌ Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      throw new Error(error.response?.data?.message || error.message || 'Ошибка авторизации через Telegram Mini App');
    }
  }

  /**
   * Нативная авторизация через Telegram Login Widget
   * БЕЗОПАСНО: Валидация подписи выполняется на сервере
   * КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios для обхода interceptors
   */
  async telegramLogin(telegramData: {
    id: number;
    first_name: string;
    last_name?: string;
    username?: string;
    photo_url?: string;
    auth_date: number;
    hash: string;
  }): Promise<{ user: AuthUser; tokens: AuthTokens }> {
    try {
      // КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios без interceptors
      const response = await httpClient['client'].post<LoginResponse>('/auth/telegram-login', telegramData, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || 'Ошибка авторизации через Telegram');
      }

      const { user, access_token, refresh_token, expires_in, token_type } = response.data.data;
      
      const tokens: AuthTokens = {
        access_token,
        refresh_token,
        expires_in,
        token_type
      };

      // Сохраняем токены и пользователя
      this.saveTokens(tokens);
      this.saveUser(user);

      return { user, tokens };
    } catch (error: any) {
      console.error('Telegram login error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Ошибка авторизации через Telegram');
    }
  }

  /**
   * Обновление токенов
   * КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios для обхода interceptors
   */
  async refreshTokens(): Promise<AuthTokens> {
    try {
      const currentTokens = this.getStoredTokens();
      if (!currentTokens?.refresh_token) {
        throw new Error('Refresh token не найден');
      }

      // КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios без interceptors для предотвращения циклов
      const response = await httpClient['client'].post<RefreshResponse>('/auth/refresh', {
        refresh_token: currentTokens.refresh_token
      }, {
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || 'Ошибка обновления токенов');
      }

      const tokens: AuthTokens = {
        access_token: response.data.data.access_token,
        refresh_token: response.data.data.refresh_token,
        expires_in: response.data.data.expires_in,
        token_type: response.data.data.token_type
      };

      this.saveTokens(tokens);
      return tokens;
    } catch (error: any) {
      console.error('Token refresh error:', error);
      // Очищаем недействительные токены
      this.clearStoredData();
      throw new Error(error.response?.data?.message || error.message || 'Ошибка обновления токенов');
    }
  }

  /**
   * Получение информации о текущем пользователе
   */
  async getCurrentUser(): Promise<AuthUser> {
    try {
      const response = await httpClient.get<UserResponse>('/auth/me');
      
      if (!response.success || !response.data?.user) {
        throw new Error('Не удалось получить данные пользователя');
      }

      const user = response.data.user;
      this.saveUser(user);
      return user;
    } catch (error: any) {
      console.error('Get current user error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Ошибка получения данных пользователя');
    }
  }

  /**
   * Выход из системы
   * КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios для обхода interceptors
   */
  async logout(): Promise<void> {
    try {
      // КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios без interceptors
      await httpClient['client'].post<LogoutResponse>('/auth/logout', {}, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
    } catch (error: any) {
      console.error('Logout error:', error);
      // Продолжаем выход даже при ошибке API
    } finally {
      this.clearStoredData();
    }
  }

  /**
   * Выход из всех сессий
   * КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios для обхода interceptors
   */
  async logoutAll(): Promise<void> {
    try {
      // КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios без interceptors
      await httpClient['client'].post<LogoutResponse>('/auth/logout-all', {}, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
    } catch (error: any) {
      console.error('Logout all error:', error);
    } finally {
      this.clearStoredData();
    }
  }

  /**
   * Сохранение токенов в localStorage
   */
  private saveTokens(tokens: AuthTokens): void {
    try {
      localStorage.setItem(AuthApiClient.TOKEN_KEY, JSON.stringify(tokens));
    } catch (error) {
      console.error('Error saving tokens:', error);
    }
  }

  /**
   * Сохранение пользователя в localStorage
   */
  private saveUser(user: AuthUser): void {
    try {
      localStorage.setItem(AuthApiClient.USER_KEY, JSON.stringify(user));
    } catch (error) {
      console.error('Error saving user:', error);
    }
  }

  /**
   * Получение сохраненных токенов
   */
  getStoredTokens(): AuthTokens | null {
    try {
      const stored = localStorage.getItem(AuthApiClient.TOKEN_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('Error loading tokens:', error);
      return null;
    }
  }

  /**
   * Получение сохраненного пользователя
   */
  getStoredUser(): AuthUser | null {
    try {
      const stored = localStorage.getItem(AuthApiClient.USER_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('Error loading user:', error);
      return null;
    }
  }

  /**
   * Очистка сохраненных данных
   */
  clearStoredData(): void {
    try {
      localStorage.removeItem(AuthApiClient.TOKEN_KEY);
      localStorage.removeItem(AuthApiClient.USER_KEY);
    } catch (error) {
      console.error('Error clearing stored data:', error);
    }
  }

  /**
   * Проверка валидности токена
   * ИСПРАВЛЕНО: Добавлена проверка структуры токена для совместимости с новой архитектурой
   */
  isTokenValid(tokens: AuthTokens | null): boolean {
    if (!tokens?.access_token) return false;
    
    try {
      // Декодируем JWT токен для проверки срока действия и структуры
      const payload = JSON.parse(atob(tokens.access_token.split('.')[1]));
      const now = Math.floor(Date.now() / 1000);
      
      // Проверяем срок действия
      if (payload.exp <= now) {
        console.log('🕐 Token expired');
        return false;
      }
      
      // КРИТИЧЕСКИ ВАЖНО: Проверяем наличие поля role для совместимости с новой архитектурой
      // Старые токены без role должны быть инвалидированы
      if (!payload.role) {
        console.log('🔄 Token missing role field, invalidating for architecture compatibility');
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Error validating token:', error);
      return false;
    }
  }
}

/**
 * Утилиты для работы с Telegram Web App
 * ОБНОВЛЕНО: Интеграция с нативным initData API
 */
export class TelegramAuthUtils {
  /**
   * Проверка, запущено ли приложение в Telegram Mini App
   * ИСПРАВЛЕНО: Добавлена проверка реальности Mini App среды
   */
  static isTelegramMiniApp(): boolean {
    const webApp = window.Telegram?.WebApp;
    if (!webApp) return false;
    
    // Проверяем, что это реальный Mini App, а не просто загруженный скрипт
    // В реальном Mini App должны быть либо initData, либо user в initDataUnsafe
    const hasInitData = !!(webApp.initData && webApp.initData.length > 0);
    const hasUserData = !!(webApp.initDataUnsafe?.user?.id);
    
    const isRealMiniApp = hasInitData || hasUserData;
    
    console.log('🔍 Telegram Mini App detection:', {
      webAppExists: !!webApp,
      hasInitData,
      hasUserData,
      isRealMiniApp
    });
    
    return isRealMiniApp;
  }

  /**
   * УСТАРЕЛО: Получение данных пользователя из initDataUnsafe
   * ПРЕДУПРЕЖДЕНИЕ: Использует небезопасные данные, только для UI
   */
  static getTelegramUser(): LoginCredentials | null {
    if (!this.isTelegramMiniApp()) return null;

    const webApp = window.Telegram?.WebApp;
    const user = webApp?.initDataUnsafe?.user;

    console.log('🔍 Debug getTelegramUser:', {
      webApp: !!webApp,
      initDataUnsafe: !!webApp?.initDataUnsafe,
      user: !!user,
      userId: user?.id
    });

    if (!user?.id) {
      console.warn('❌ No user data in initDataUnsafe');
      return null;
    }

    console.warn('⚠️ Используются небезопасные данные initDataUnsafe. Только для отображения UI!');

    return {
      telegram_id: user.id,
      username: user.username,
      first_name: user.first_name,
      last_name: user.last_name
    };
  }

  /**
   * НОВЫЙ: Получение подписанных initData для авторизации
   * БЕЗОПАСНО: Использует криптографически подписанные данные
   */
  static getTelegramInitData(): string | null {
    if (!this.isTelegramMiniApp()) return null;

    const webApp = window.Telegram?.WebApp;
    const initData = webApp?.initData;

    if (!initData) {
      console.error('❌ initData недоступны в Telegram Mini App');
      return null;
    }

    return initData;
  }

  /**
   * НОВЫЙ: Получение start параметра из initData
   * ИСПРАВЛЕНО: Парсинг из строки initData вместо несуществующего поля
   */
  static getStartParam(): string | null {
    if (!this.isTelegramMiniApp()) return null;

    const webApp = window.Telegram?.WebApp;
    const initData = webApp?.initData;
    
    if (!initData) return null;

    try {
      const urlParams = new URLSearchParams(initData);
      return urlParams.get('start_param');
    } catch (error) {
      console.error('❌ Ошибка парсинга start_param из initData:', error);
      return null;
    }
  }

  /**
   * Инициализация Telegram Web App
   */
  static initTelegramWebApp(): TelegramWebApp | null {
    if (!this.isTelegramMiniApp()) return null;

    const webApp = window.Telegram?.WebApp;
    if (webApp) {
      webApp.ready();
      webApp.expand();
    }

    return webApp || null;
  }

  /**
   * Показ уведомления в Telegram
   */
  static showTelegramAlert(message: string): void {
    if (this.isTelegramMiniApp()) {
      window.Telegram?.WebApp.showAlert(message);
    } else {
      alert(message);
    }
  }

  /**
   * Показ подтверждения в Telegram
   */
  static showTelegramConfirm(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.isTelegramMiniApp()) {
        window.Telegram?.WebApp.showConfirm(message, resolve);
      } else {
        resolve(confirm(message));
      }
    });
  }

  /**
   * Закрытие Mini App
   */
  static closeTelegramApp(): void {
    if (this.isTelegramMiniApp()) {
      window.Telegram?.WebApp.close();
    }
  }

  /**
   * Настройка темы из Telegram
   */
  static getTelegramTheme(): 'light' | 'dark' {
    if (this.isTelegramMiniApp()) {
      return window.Telegram?.WebApp.colorScheme || 'light';
    }
    return 'light';
  }
}

// Singleton экземпляр
export const authApi = new AuthApiClient();