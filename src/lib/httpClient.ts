import axios, { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig, AxiosError } from 'axios';
import { AuthTokens } from '../types/auth';

// HTTP client configuration
// Production: /api (relative path via Nginx proxy)
// Development: /api (relative path via Vite proxy)
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// Token management
let authTokens: AuthTokens | null = null;
let refreshTokenPromise: Promise<AuthTokens> | null = null;
let isRefreshing = false;
let refreshAttempts = 0;
const MAX_REFRESH_ATTEMPTS = 3;
const REFRESH_COOLDOWN = 5000; // 5 секунд между попытками
let lastRefreshAttempt = 0;

class HttpClient {
  public client: AxiosInstance; // Делаем публичным для доступа в authApi

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor for authentication and logging
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`, config.params ? `Params: ${JSON.stringify(config.params)}` : '');
        
        // Add authorization header if tokens are available
        // Exclude public endpoints that don't require authentication
        const publicEndpoints = [
          '/auth/login',
          '/auth/telegram-login',
          '/auth/telegram-miniapp',
          '/auth/refresh',
          '/auth/logout',
          '/auth/logout-all',
          '/moderation/api-tokens/validate'
        ];
        const isPublicEndpoint = publicEndpoints.some(endpoint => config.url?.includes(endpoint));
        
        if (authTokens?.access_token && !isPublicEndpoint) {
          config.headers.Authorization = `Bearer ${authTokens.access_token}`;
        }
        
        return config;
      },
      (error: AxiosError) => {
        console.error('Request interceptor error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling and token refresh
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        return response;
      },
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
        
        console.error('API Error:', {
          status: error.response?.status,
          message: (error.response?.data as any)?.message || error.message,
          url: error.config?.url,
        });
        
        // Handle token refresh on 401 errors
        // КРИТИЧЕСКИ ВАЖНО: Исключаем только проблемные auth endpoints из автоматического refresh
        const problematicAuthEndpoints = [
          '/auth/login',
          '/auth/telegram-login',
          '/auth/telegram-miniapp',
          '/auth/refresh',
          '/auth/logout',
          '/auth/logout-all'
        ];
        const isProblematicAuthEndpoint = problematicAuthEndpoints.some(endpoint =>
          originalRequest.url?.includes(endpoint)
        );
        
        if (error.response?.status === 401 && !originalRequest._retry && authTokens?.refresh_token && !isProblematicAuthEndpoint) {
          originalRequest._retry = true;
          
          try {
            const newTokens = await this.refreshTokens();
            this.setTokens(newTokens);
            
            // Retry original request with new token
            originalRequest.headers.Authorization = `Bearer ${newTokens.access_token}`;
            
            return this.client(originalRequest);
          } catch (refreshError: any) {
            console.error('❌ Token refresh failed:', refreshError.message);
            
            // Проверяем, не является ли это rate limiting
            if (refreshError.response?.status === 429 || refreshError.message.includes('Too many')) {
              console.warn('⚠️ Rate limited during token refresh, not logging out');
              // Возвращаем оригинальную ошибку, не логаутим пользователя
              return Promise.reject(error);
            }
            
            this.clearTokens();
            
            // Определяем тип ошибки для правильной обработки
            const errorData = refreshError.response?.data;
            const isTokenExpired = errorData?.code === 'REFRESH_TOKEN_EXPIRED' ||
                                 errorData?.code === 'INVALID_REFRESH_TOKEN';
            
            if (isTokenExpired) {
              console.log('🔄 Refresh token expired, triggering logout');
              window.dispatchEvent(new CustomEvent('auth:logout', {
                detail: { reason: 'token_expired', message: 'Сессия истекла' }
              }));
            } else {
              console.log('🚨 Critical auth error, triggering logout');
              window.dispatchEvent(new CustomEvent('auth:logout', {
                detail: { reason: 'auth_error', message: 'Ошибка авторизации' }
              }));
            }
            
            return Promise.reject(refreshError);
          }
        }
        
        // Handle rate limiting specifically
        if (error.response?.status === 429) {
          console.warn('⚠️ Rate limited, request will be rejected without logout');
          return Promise.reject(error);
        }
        
        // Handle specific error cases
        if (error.response?.status === 401) {
          console.error('Unauthorized access - authentication required');
        } else if (error.response?.status === 403) {
          console.error('Forbidden - insufficient permissions');
        } else if (error.response?.status && error.response.status >= 500) {
          console.error('Server error - please try again later');
        }
        
        return Promise.reject(error);
      }
    );
  }

  // Token management methods
  setTokens(tokens: AuthTokens | null): void {
    authTokens = tokens;
    if (tokens) {
      localStorage.setItem('auth_tokens', JSON.stringify(tokens));
    } else {
      localStorage.removeItem('auth_tokens');
    }
  }

  getTokens(): AuthTokens | null {
    if (!authTokens) {
      const stored = localStorage.getItem('auth_tokens');
      if (stored) {
        try {
          authTokens = JSON.parse(stored);
        } catch (error) {
          console.error('Failed to parse stored tokens:', error);
          localStorage.removeItem('auth_tokens');
        }
      }
    }
    return authTokens;
  }

  clearTokens(): void {
    authTokens = null;
    localStorage.removeItem('auth_tokens');
  }

  private async refreshTokens(): Promise<AuthTokens> {
    if (!authTokens?.refresh_token) {
      throw new Error('No refresh token available');
    }

    // Проверяем cooldown между попытками
    const now = Date.now();
    if (now - lastRefreshAttempt < REFRESH_COOLDOWN) {
      throw new Error('Too many refresh attempts, please wait');
    }

    // Проверяем максимальное количество попыток
    if (refreshAttempts >= MAX_REFRESH_ATTEMPTS) {
      console.error('❌ Maximum refresh attempts exceeded, clearing tokens');
      this.clearTokens();
      throw new Error('Too many authentication attempts, please try again later');
    }

    // Prevent multiple simultaneous refresh requests
    if (isRefreshing || refreshTokenPromise) {
      console.log('🔄 Refresh already in progress, waiting...');
      if (refreshTokenPromise) {
        return refreshTokenPromise;
      }
      throw new Error('Token refresh already in progress');
    }

    isRefreshing = true;
    lastRefreshAttempt = now;
    refreshAttempts++;

    console.log(`🔄 Starting token refresh attempt ${refreshAttempts}/${MAX_REFRESH_ATTEMPTS}`);

    refreshTokenPromise = (async () => {
      try {
        // КРИТИЧЕСКИ ВАЖНО: Прямой вызов axios без interceptors для refresh
        const response = await axios.post<{
          success: boolean;
          data: AuthTokens;
          message?: string;
        }>(`${API_BASE_URL}/auth/refresh`, {
          refresh_token: authTokens.refresh_token,
        }, {
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
          }
        });

        if (!response.data.success || !response.data.data) {
          throw new Error(response.data.message || 'Token refresh failed');
        }

        const newTokens = response.data.data;
        
        // Сбрасываем счетчик при успешном обновлении
        refreshAttempts = 0;
        console.log('✅ Token refresh successful');
        
        return newTokens;
      } catch (error: any) {
        console.error('❌ Token refresh failed:', error.message);
        
        // При 429 (rate limit) не увеличиваем счетчик критических ошибок
        if (error.response?.status === 429) {
          refreshAttempts = Math.max(0, refreshAttempts - 1); // Не наказываем за rate limit
          throw new Error('Too many authentication attempts, please try again later');
        }
        
        throw error;
      }
    })();

    try {
      const newTokens = await refreshTokenPromise;
      return newTokens;
    } finally {
      isRefreshing = false;
      refreshTokenPromise = null;
    }
  }

  // Generic HTTP methods
  async get<T>(url: string, params?: Record<string, any>): Promise<T> {
    const response = await this.client.get<T>(url, { params });
    return response.data;
  }

  async post<T>(url: string, data?: any): Promise<T> {
    const response = await this.client.post<T>(url, data);
    return response.data;
  }

  async put<T>(url: string, data?: any): Promise<T> {
    const response = await this.client.put<T>(url, data);
    return response.data;
  }

  async patch<T>(url: string, data?: any): Promise<T> {
    const response = await this.client.patch<T>(url, data);
    return response.data;
  }

  async delete<T>(url: string, params?: Record<string, any>, config?: { data?: any }): Promise<T> {
    const response = await this.client.delete<T>(url, { ...config, params });
    return response.data;
  }

  // Health check method
  async healthCheck(): Promise<{ status: string; timestamp: string; uptime: number }> {
    return this.get('/health');
  }
}

// Export singleton instance
export const httpClient = new HttpClient();
export default httpClient;