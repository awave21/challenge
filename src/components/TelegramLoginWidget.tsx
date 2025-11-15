import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { TelegramLoginData, TelegramLoginWidgetConfig } from '../types/auth';

interface TelegramLoginWidgetProps {
  botName: string;
  buttonSize?: 'large' | 'medium' | 'small';
  cornerRadius?: number;
  requestAccess?: 'write';
  usePic?: boolean;
  lang?: string;
  onAuthSuccess?: (data: TelegramLoginData) => void;
  onAuthError?: (error: Error) => void;
  className?: string;
}

declare global {
  interface Window {
    TelegramLoginWidget?: {
      dataOnauth: (user: any) => void;
    };
  }
}

export function TelegramLoginWidget({
  botName,
  buttonSize = 'large',
  cornerRadius = 10,
  requestAccess,
  usePic = true,
  lang = 'ru',
  onAuthSuccess,
  onAuthError,
  className = ''
}: TelegramLoginWidgetProps) {
  const { telegramLogin } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Уникальный callback для этого экземпляра виджета
  const callbackName = `telegramLoginCallback_${Math.random().toString(36).substr(2, 9)}`;

  useEffect(() => {
    if (!containerRef.current || !botName) return;

    const container = containerRef.current;
    
    // Очищаем контейнер
    container.innerHTML = '';
    setError(null);

    // Создаем глобальный callback
    (window as any)[callbackName] = async (userData: any) => {
      // Защита от повторных вызовов
      if (isProcessing) {
        console.log('Telegram login already in progress, ignoring duplicate call');
        return;
      }

      setIsProcessing(true);
      setIsLoading(true);
      setError(null);

      try {
        // Валидируем обязательные поля
        if (!userData.id || !userData.auth_date || !userData.hash) {
          throw new Error('Неполные данные авторизации от Telegram');
        }

        const telegramData: TelegramLoginData = {
          id: userData.id,
          first_name: userData.first_name || '',
          last_name: userData.last_name || '',
          username: userData.username || '',
          photo_url: userData.photo_url || '',
          auth_date: userData.auth_date,
          hash: userData.hash
        };

        // Вызываем callback пропса если есть
        if (onAuthSuccess) {
          onAuthSuccess(telegramData);
        }

        // Выполняем авторизацию через контекст
        await telegramLogin(telegramData);

      } catch (error: any) {
        console.error('Telegram login error:', error);
        const errorMessage = error.message || 'Ошибка авторизации через Telegram';
        setError(errorMessage);
        
        if (onAuthError) {
          onAuthError(new Error(errorMessage));
        }
      } finally {
        setIsLoading(false);
        setIsProcessing(false);
      }
    };

    // Создаем скрипт для загрузки виджета
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-login', botName);
    script.setAttribute('data-size', buttonSize);
    script.setAttribute('data-radius', cornerRadius.toString());
    script.setAttribute('data-onauth', `${callbackName}(user)`);
    script.setAttribute('data-request-access', requestAccess || '');
    script.setAttribute('data-userpic', usePic.toString());
    script.setAttribute('data-lang', lang);

    // Обработка ошибок загрузки скрипта
    script.onerror = () => {
      setError('Не удалось загрузить виджет Telegram');
      if (onAuthError) {
        onAuthError(new Error('Не удалось загрузить виджет Telegram'));
      }
    };

    container.appendChild(script);

    // Cleanup функция
    return () => {
      // Удаляем глобальный callback
      if ((window as any)[callbackName]) {
        delete (window as any)[callbackName];
      }
      
      // Очищаем контейнер
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [botName, buttonSize, cornerRadius, requestAccess, usePic, lang, callbackName, telegramLogin, onAuthSuccess, onAuthError]);

  if (error) {
    return (
      <div className={`telegram-login-error ${className}`}>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`telegram-login-widget ${className}`}>
      <div 
        ref={containerRef}
        className={`telegram-widget-container ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}
      />
      {isLoading && (
        <div className="flex items-center justify-center mt-2">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
          <span className="ml-2 text-sm text-gray-600">Авторизация...</span>
        </div>
      )}
    </div>
  );
}

// Утилиты для работы с Telegram Login Widget
export const TelegramLoginUtils = {
  /**
   * Проверяет доступность Telegram Login Widget
   */
  isAvailable(): boolean {
    return typeof window !== 'undefined' && 'postMessage' in window;
  },

  /**
   * Валидирует конфигурацию виджета
   */
  validateConfig(config: TelegramLoginWidgetConfig): boolean {
    if (!config.bot_name || config.bot_name.trim() === '') {
      console.error('TelegramLoginWidget: bot_name is required');
      return false;
    }

    if (config.corner_radius && (config.corner_radius < 0 || config.corner_radius > 20)) {
      console.error('TelegramLoginWidget: corner_radius must be between 0 and 20');
      return false;
    }

    return true;
  },

  /**
   * Создает URL для ручной авторизации через Telegram
   */
  createAuthUrl(botName: string, returnUrl: string): string {
    const params = new URLSearchParams({
      bot_id: botName,
      origin: window.location.origin,
      return_to: returnUrl
    });

    return `https://oauth.telegram.org/auth?${params.toString()}`;
  }
};