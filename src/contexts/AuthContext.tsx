import React, { createContext, useContext, useReducer, useEffect, useCallback, useRef } from 'react';
import { authApi, TelegramAuthUtils } from '../lib/authApi';
import { httpClient } from '../lib/httpClient';
import type {
  AuthState,
  AuthContextType,
  AuthUser,
  AuthTokens,
  LoginCredentials,
  AuthMethod,
  AuthEnvironment,
  TelegramLoginData
} from '../types/auth';

// Действия для reducer
type AuthAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'LOGIN_SUCCESS'; payload: { user: AuthUser; tokens: AuthTokens } }
  | { type: 'LOGOUT' }
  | { type: 'UPDATE_TOKENS'; payload: AuthTokens }
  | { type: 'UPDATE_USER'; payload: AuthUser }
  | { type: 'CLEAR_ERROR' };

// Начальное состояние
const initialState: AuthState = {
  user: null,
  tokens: null,
  isAuthenticated: false,
  isLoading: true,
  error: null
};

// Reducer для управления состоянием авторизации
function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    
    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false };
    
    case 'LOGIN_SUCCESS':
      // Синхронизируем токены с httpClient
      httpClient.setTokens(action.payload.tokens);
      return {
        ...state,
        user: action.payload.user,
        tokens: action.payload.tokens,
        isAuthenticated: true,
        isLoading: false,
        error: null
      };
    
    case 'LOGOUT':
      // Очищаем токены в httpClient
      httpClient.clearTokens();
      return {
        ...state,
        user: null,
        tokens: null,
        isAuthenticated: false,
        isLoading: false,
        error: null
      };
    
    case 'UPDATE_TOKENS':
      // Синхронизируем обновленные токены с httpClient
      httpClient.setTokens(action.payload);
      return {
        ...state,
        tokens: action.payload,
        error: null
      };
    
    case 'UPDATE_USER':
      return {
        ...state,
        user: action.payload,
        error: null
      };
    
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    
    default:
      return state;
  }
}

// Создание контекста
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Провайдер контекста
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);
  
  // Централизованная система авторизации - только один активный запрос
  const authStateRef = useRef<{
    isAuthenticating: boolean;
    authPromise: Promise<any> | null;
  }>({
    isAuthenticating: false,
    authPromise: null
  });

  // Определение среды выполнения
  const getAuthEnvironment = useCallback((): AuthEnvironment => {
    const isTelegramMiniApp = TelegramAuthUtils.isTelegramMiniApp();
    return {
      isTelegramMiniApp,
      isBrowser: !isTelegramMiniApp,
      telegramWebApp: isTelegramMiniApp ? TelegramAuthUtils.initTelegramWebApp() || undefined : undefined
    };
  }, []);

  // ОТКЛЮЧЕНО: Автоматическое обновление токенов теперь обрабатывается в httpClient
  // Это предотвращает дублирование логики и циклические запросы
  const scheduleTokenRefresh = useCallback((tokens: AuthTokens) => {
    console.log('📝 Token refresh scheduling disabled - handled by httpClient interceptor');
    // Логика перенесена в httpClient для централизованной обработки
  }, []);

  // Централизованный метод авторизации - гарантирует только один активный запрос
  const performAuth = useCallback(async (authFunction: () => Promise<{ user: AuthUser; tokens: AuthTokens }>) => {
    // Если уже идет авторизация, возвращаем существующий промис
    if (authStateRef.current.isAuthenticating && authStateRef.current.authPromise) {
      console.log('🔄 Auth already in progress, returning existing promise');
      return authStateRef.current.authPromise;
    }

    // Начинаем новую авторизацию
    authStateRef.current.isAuthenticating = true;
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'CLEAR_ERROR' });

    const authPromise = (async () => {
      try {
        const { user, tokens } = await authFunction();
        dispatch({ type: 'LOGIN_SUCCESS', payload: { user, tokens } });
        scheduleTokenRefresh(tokens);
        return { user, tokens };
      } catch (error: any) {
        dispatch({ type: 'SET_ERROR', payload: error.message });
        throw error;
      } finally {
        authStateRef.current.isAuthenticating = false;
        authStateRef.current.authPromise = null;
      }
    })();

    authStateRef.current.authPromise = authPromise;
    return authPromise;
  }, [scheduleTokenRefresh]);

  // Вход в систему
  const login = useCallback(async (credentials: LoginCredentials) => {
    return performAuth(() => authApi.login(credentials));
  }, [performAuth]);

  // Нативная авторизация через Telegram Login Widget
  const telegramLogin = useCallback(async (telegramData: TelegramLoginData) => {
    return performAuth(() => authApi.telegramLogin(telegramData));
  }, [performAuth]);

  // НОВЫЙ: Нативная авторизация через Telegram Mini App initData
  const telegramMiniAppLogin = useCallback(async (initData: string, startParam?: string) => {
    return performAuth(() => authApi.telegramMiniAppLogin(initData, startParam));
  }, [performAuth]);

  // ОБНОВЛЕНО: Принудительный автоматический вход для Telegram Mini App с нативным initData
  const forceAutoLoginIfTelegramMiniApp = useCallback(async () => {
    const environment = getAuthEnvironment();

    if (environment.isTelegramMiniApp) {
      console.log('🔍 Telegram Mini App detected, checking authentication...');

      // НОВЫЙ ПОДХОД: Используем криптографически подписанные initData
      const initData = TelegramAuthUtils.getTelegramInitData();
      const startParam = TelegramAuthUtils.getStartParam();

      if (initData) {
        dispatch({ type: 'SET_LOADING', payload: true });
        try {
          console.log('🔐 Attempting secure auto-login for Telegram Mini App with initData');
          await telegramMiniAppLogin(initData, startParam || undefined);
          console.log('✅ Secure Mini App auto-login successful');
          return true;
        } catch (error) {
          console.error('❌ Secure Mini App auto-login failed:', error);

          // FALLBACK: Пробуем старый метод с initDataUnsafe
          const telegramUser = TelegramAuthUtils.getTelegramUser();
          if (telegramUser) {
            try {
              console.warn('⚠️ Fallback to unsafe initDataUnsafe method');
              await login(telegramUser);
              console.log('✅ Fallback login successful');
              return true;
            } catch (fallbackError) {
              console.error('❌ Fallback login also failed:', fallbackError);
            }
          }

          dispatch({ type: 'SET_ERROR', payload: 'Не удалось войти автоматически. Попробуйте войти вручную.' });
          return false;
        }
      } else {
        console.warn('⚠️ initData недоступны, используем fallback метод');

        // FALLBACK для случаев, когда initData недоступны
        const telegramUser = TelegramAuthUtils.getTelegramUser();
        if (telegramUser) {
          dispatch({ type: 'SET_LOADING', payload: true });
          try {
            console.log('Fallback auto-login for Telegram Mini App user:', telegramUser.telegram_id);
            await login(telegramUser);
            console.log('✅ Fallback auto-login successful');
            return true;
          } catch (error) {
            console.error('❌ Fallback auto-login failed:', error);
            dispatch({ type: 'SET_ERROR', payload: 'Не удалось войти автоматически. Попробуйте войти вручную.' });
            return false;
          }
        } else {
          console.error('❌ No user data available in Telegram Mini App');
          dispatch({ type: 'SET_ERROR', payload: 'Не удалось получить данные пользователя из Telegram. Проверьте настройки Mini App.' });
          return false;
        }
      }
    }

    return false;
  }, [login, telegramMiniAppLogin, getAuthEnvironment]);

  // ОБНОВЛЕНО: Автоматический вход через Telegram Mini App с приоритетом initData
  const attemptTelegramAutoLogin = useCallback(async () => {
    const environment = getAuthEnvironment();

    if (environment.isTelegramMiniApp) {
      console.log('🔍 Telegram Mini App detected, attempting auto-login...');

      // ПРИОРИТЕТ 1: Безопасный метод с initData
      const initData = TelegramAuthUtils.getTelegramInitData();
      const startParam = TelegramAuthUtils.getStartParam();

      if (initData) {
        try {
          console.log('🔐 Attempting secure Telegram Mini App login with initData');
          await telegramMiniAppLogin(initData, startParam || undefined);
          console.log('✅ Secure Telegram Mini App login successful');
          return true;
        } catch (error) {
          console.error('❌ Secure Telegram auto-login failed:', error);
          // Продолжаем к fallback методу
        }
      } else {
        console.warn('⚠️ initData недоступны в Telegram Mini App');
      }

      // ПРИОРИТЕТ 2: Fallback метод с initDataUnsafe
      const telegramUser = TelegramAuthUtils.getTelegramUser();
      if (telegramUser) {
        try {
          console.warn('⚠️ Fallback to unsafe method for Telegram Mini App login:', telegramUser.telegram_id);
          await login(telegramUser);
          console.log('✅ Fallback Telegram Mini App login successful');
          return true;
        } catch (error) {
          console.error('❌ Fallback Telegram auto-login failed:', error);
          return false;
        }
      } else {
        console.error('❌ No user data available in Telegram Mini App');
        dispatch({ type: 'SET_ERROR', payload: 'Не удалось получить данные пользователя из Telegram Mini App' });
        return false;
      }
    }

    return false;
  }, [login, telegramMiniAppLogin, getAuthEnvironment]);

  // Выход из системы
  const logout = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    
    try {
      await authApi.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      dispatch({ type: 'LOGOUT' });
    }
  }, []);

  // Обновление токенов - упрощено, основная логика в httpClient
  const refreshTokens = useCallback(async (): Promise<void> => {
    try {
      const newTokens = await authApi.refreshTokens();
      dispatch({ type: 'UPDATE_TOKENS', payload: newTokens });
    } catch (error: any) {
      // Не логаутим при rate limiting - пусть пользователь попробует позже
      if (error.response?.status === 429 || error.message.includes('Too many')) {
        console.warn('⚠️ Rate limited during manual refresh, not logging out');
        throw error;
      }
      
      // Логаутим только при критических ошибках авторизации
      if (error.response?.status === 401 || error.response?.status === 403) {
        dispatch({ type: 'SET_ERROR', payload: 'Сессия истекла. Необходимо войти заново.' });
        logout();
      }
      
      throw error;
    }
  }, [logout]);

  // Очистка ошибки
  const clearError = useCallback(() => {
    dispatch({ type: 'CLEAR_ERROR' });
  }, []);

  // Обновление данных пользователя - ОТКЛЮЧЕНО для предотвращения лишних запросов
  const updateUser = useCallback(async () => {
    console.log('📝 User update disabled to prevent excessive API calls');
    // Данные пользователя обновляются только при логине
    // Это предотвращает лишние запросы и потенциальные циклы
  }, []);

  // Инициализация при загрузке
  useEffect(() => {
    const initializeAuth = async () => {
      dispatch({ type: 'SET_LOADING', payload: true });

      try {
        // Проверяем сохраненные данные
        const storedTokens = authApi.getStoredTokens();
        const storedUser = authApi.getStoredUser();

        if (storedTokens && storedUser && authApi.isTokenValid(storedTokens)) {
          // Восстанавливаем сессию
          dispatch({ type: 'LOGIN_SUCCESS', payload: { user: storedUser, tokens: storedTokens } });
          scheduleTokenRefresh(storedTokens);
          
          // ОТКЛЮЧЕНО: Фоновое обновление пользователя может вызывать бесконечные циклы
          // updateUser().catch(console.error);
        } else {
          // Пытаемся автоматический вход через Telegram
          const autoLoginSuccess = await attemptTelegramAutoLogin();
          
          if (!autoLoginSuccess) {
            // Очищаем недействительные данные
            authApi.clearStoredData();
            httpClient.clearTokens();
            dispatch({ type: 'SET_LOADING', payload: false });
          }
        }
      } catch (error: any) {
        console.error('Auth initialization error:', error);
        authApi.clearStoredData();
        httpClient.clearTokens();
        dispatch({ type: 'SET_ERROR', payload: error.message });
      }
    };

    // Обработчик события выхода из httpClient
    const handleHttpClientLogout = (event: any) => {
      const detail = event.detail || {};
      console.log('🚨 HttpClient requested logout:', detail.reason || 'unknown');
      
      // Устанавливаем соответствующее сообщение об ошибке
      if (detail.reason === 'token_expired') {
        dispatch({ type: 'SET_ERROR', payload: 'Сессия истекла. Войдите заново.' });
      } else if (detail.reason === 'auth_error') {
        dispatch({ type: 'SET_ERROR', payload: 'Произошла ошибка авторизации. Войдите заново.' });
      }
      
      logout();
    };

    // Подписываемся на события httpClient
    window.addEventListener('auth:logout', handleHttpClientLogout);

    initializeAuth();

    return () => {
      window.removeEventListener('auth:logout', handleHttpClientLogout);
    };
  }, [scheduleTokenRefresh, updateUser, attemptTelegramAutoLogin, logout]);

  // Обработка изменений видимости страницы для обновления токенов
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && state.isAuthenticated && state.tokens) {
        // Проверяем токен при возвращении на страницу
        if (!authApi.isTokenValid(state.tokens)) {
          refreshTokens().catch(() => {
            // Если обновление не удалось, выходим
            logout();
          });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [state.isAuthenticated, state.tokens, refreshTokens, logout]);

  // Обработка событий Telegram Web App
  useEffect(() => {
    const environment = getAuthEnvironment();
    
    if (environment.telegramWebApp) {
      const webApp = environment.telegramWebApp;
      
      // Настройка темы
      const theme = TelegramAuthUtils.getTelegramTheme();
      document.documentElement.setAttribute('data-theme', theme);
      
      // Обработка закрытия приложения - просто закрываем без диалогов
      const handleBackButton = () => {
        TelegramAuthUtils.closeTelegramApp();
      };

      webApp.BackButton.onClick(handleBackButton);
      webApp.BackButton.show();

      return () => {
        webApp.BackButton.offClick(handleBackButton);
        webApp.BackButton.hide();
      };
    }
  }, [state.isAuthenticated, logout, getAuthEnvironment]);

  const contextValue: AuthContextType = {
    ...state,
    login,
    telegramLogin,
    telegramMiniAppLogin,
    logout,
    refreshTokens,
    clearError,
    forceAutoLoginIfTelegramMiniApp,
    updateUser
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

// Hook для использования контекста
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Упрощенные утилиты для stateless JWT системы
export const AuthUtils = {
  isOwner: (user: AuthUser | null): boolean => {
    // Проверяем роль owner в токене пользователя
    // В stateless JWT системе роли должны быть включены в токен
    return !!(user && user.role === 'owner');
  },
  
  isAdmin: (user: AuthUser | null): boolean => {
    return !!(user && (user.role === 'admin' || user.role === 'owner'));
  },
  
  isAuthenticated: (user: AuthUser | null): boolean => !!user,
  
  canAccess: (user: AuthUser | null): boolean => !!user && !user.is_blocked
};