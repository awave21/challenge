import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { TelegramAuthUtils } from '../lib/authApi';
import { TelegramLoginWidget } from '../components/TelegramLoginWidget';
import { LogIn, Smartphone, Globe, AlertCircle, Loader2 } from 'lucide-react';
import type { LoginCredentials, TelegramLoginData } from '../types/auth';

export function LoginPage() {
  const {
    login,
    telegramLogin,
    telegramMiniAppLogin,
    isAuthenticated,
    isLoading,
    error,
    clearError,
    forceAutoLoginIfTelegramMiniApp
  } = useAuth();
  const [loginMethod, setLoginMethod] = useState<'auto' | 'manual' | 'telegram_widget'>('auto');
  const [formData, setFormData] = useState<LoginCredentials>({
    telegram_id: 0,
    username: '',
    first_name: '',
    last_name: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autoLoginAttempted, setAutoLoginAttempted] = useState(false);
  const [autoLoginFailed, setAutoLoginFailed] = useState(false);
  const [autoLoginTimeout, setAutoLoginTimeout] = useState(false);
  const [environment, setEnvironment] = useState({
    isTelegramMiniApp: false,
    telegramUser: null as LoginCredentials | null
  });

  // Определение среды выполнения при загрузке
  useEffect(() => {
    const isTelegramMiniApp = TelegramAuthUtils.isTelegramMiniApp();
    const telegramUser = isTelegramMiniApp ? TelegramAuthUtils.getTelegramUser() : null;
    
    setEnvironment({ isTelegramMiniApp, telegramUser });
    
    // Если в Telegram Mini App и есть данные пользователя, используем их
    if (telegramUser) {
      setFormData(telegramUser);
    }
  }, []);

  // Автоматическая авторизация для Telegram Mini App с таймаутом и fallback
  useEffect(() => {
    const attemptAutoLogin = async () => {
      if (environment.isTelegramMiniApp && environment.telegramUser && !autoLoginAttempted && !isAuthenticated) {
        setAutoLoginAttempted(true);
        console.log('Attempting automatic login for Telegram Mini App user');
        
        // Haptic feedback для начала авторизации
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
        }
        
        // Таймаут для автоматической авторизации (10 секунд)
        const timeoutId = setTimeout(() => {
          console.warn('Auto-login timeout reached, showing manual interface');
          // Haptic feedback для ошибки
          if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.notificationOccurred('error');
          }
          setAutoLoginTimeout(true);
        }, 10000);
        
        try {
          const success = await forceAutoLoginIfTelegramMiniApp();
          clearTimeout(timeoutId);
          
          if (!success) {
            console.warn('Auto-login failed, showing manual login interface');
            // Haptic feedback для ошибки
            if (window.Telegram?.WebApp?.HapticFeedback) {
              window.Telegram.WebApp.HapticFeedback.notificationOccurred('error');
            }
            setAutoLoginFailed(true);
          } else {
            // Haptic feedback для успеха
            if (window.Telegram?.WebApp?.HapticFeedback) {
              window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
            }
          }
        } catch (error) {
          clearTimeout(timeoutId);
          console.error('Auto-login error:', error);
          // Haptic feedback для ошибки
          if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.notificationOccurred('error');
          }
          setAutoLoginFailed(true);
        }
      }
    };

    // Небольшая задержка для корректной инициализации
    const timer = setTimeout(attemptAutoLogin, 100);
    return () => clearTimeout(timer);
  }, [environment.isTelegramMiniApp, environment.telegramUser, autoLoginAttempted, isAuthenticated, forceAutoLoginIfTelegramMiniApp]);

  // Перенаправление после успешной авторизации
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // Показываем специальный интерфейс для Telegram Mini App
  if (environment.isTelegramMiniApp && environment.telegramUser) {
    // Если автоавторизация еще не пробовалась или в процессе
    if (!autoLoginAttempted || (isLoading && !autoLoginFailed && !autoLoginTimeout)) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
          <div className="max-w-md w-full space-y-8">
            <div className="text-center">
              <div className="mx-auto h-12 w-12 bg-indigo-600 rounded-full flex items-center justify-center">
                <Smartphone className="h-6 w-6 text-white" />
              </div>
              <h2 className="mt-6 text-3xl font-bold text-gray-900 dark:text-white">
                Добро пожаловать!
              </h2>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                Выполняется автоматический вход через Telegram...
              </p>
            </div>
            
            <div className="bg-white dark:bg-gray-800 py-8 px-6 shadow-lg rounded-lg">
              <div className="text-center space-y-4">
                <div className="flex justify-center">
                  <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                    {environment.telegramUser.first_name}
                    {environment.telegramUser.last_name && ` ${environment.telegramUser.last_name}`}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    ID: {environment.telegramUser.telegram_id}
                    {environment.telegramUser.username && ` • @${environment.telegramUser.username}`}
                  </p>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Авторизация происходит автоматически...
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Если автоавторизация не удалась - показываем retry интерфейс
    if (autoLoginFailed || autoLoginTimeout) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
          <div className="max-w-md w-full space-y-8">
            <div className="text-center">
              <div className="mx-auto h-12 w-12 bg-red-600 rounded-full flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-white" />
              </div>
              <h2 className="mt-6 text-3xl font-bold text-gray-900 dark:text-white">
                Ошибка авторизации
              </h2>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                {autoLoginTimeout ? 'Превышено время ожидания' : 'Не удалось войти автоматически'}
              </p>
            </div>
            
            <div className="bg-white dark:bg-gray-800 py-8 px-6 shadow-lg rounded-lg">
              <div className="text-center space-y-4">
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                    {environment.telegramUser.first_name}
                    {environment.telegramUser.last_name && ` ${environment.telegramUser.last_name}`}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    ID: {environment.telegramUser.telegram_id}
                    {environment.telegramUser.username && ` • @${environment.telegramUser.username}`}
                  </p>
                </div>
                
                <button
                  onClick={async () => {
                    setAutoLoginAttempted(false);
                    setAutoLoginFailed(false);
                    setAutoLoginTimeout(false);
                    clearError();
                    
                    // Haptic feedback
                    if (window.Telegram?.WebApp?.HapticFeedback) {
                      window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
                    }
                    
                    // Используем новый нативный метод авторизации
                    await handleTelegramMiniAppLogin();
                  }}
                  disabled={isSubmitting || isLoading}
                  className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting || isLoading ? (
                    <>
                      <Loader2 className="animate-spin -ml-1 mr-3 h-4 w-4" />
                      Повторная попытка...
                    </>
                  ) : (
                    'Попробовать снова'
                  )}
                </button>
                
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  В Telegram Mini App доступна только автоматическая авторизация
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    }
  }

  // ОБНОВЛЕНО: Нативный вход через Telegram Mini App с initData
  const handleTelegramMiniAppLogin = async () => {
    setIsSubmitting(true);
    clearError();
    
    try {
      // ПРИОРИТЕТ 1: Безопасный метод с криптографически подписанными initData
      const initData = TelegramAuthUtils.getTelegramInitData();
      const startParam = TelegramAuthUtils.getStartParam();
      
      console.log('🔍 Диагностика Mini App авторизации:', {
        hasInitData: !!initData,
        initDataLength: initData?.length || 0,
        hasStartParam: !!startParam,
        hasTelegramUser: !!environment.telegramUser,
        webAppAvailable: !!window.Telegram?.WebApp
      });
      
      if (initData) {
        console.log('🔐 Using secure initData for Mini App login');
        await telegramMiniAppLogin(initData, startParam || undefined);
        return;
      }
      
      // КРИТИЧЕСКАЯ ПРОБЛЕМА: initData недоступны
      console.error('❌ КРИТИЧЕСКАЯ ОШИБКА: initData недоступны в Telegram Mini App!');
      console.log('🔍 Возможные причины:');
      console.log('1. Приложение запущено не через официальный Telegram интерфейс');
      console.log('2. WebApp API не полностью инициализирован');
      console.log('3. Проблемы с доменом или HTTPS сертификатом');
      console.log('4. Telegram клиент устарел');
      
      // ПРИОРИТЕТ 2: Fallback к старому методу если initData недоступны
      if (environment.telegramUser) {
        console.warn('⚠️ Fallback to unsafe initDataUnsafe method');
        await login(environment.telegramUser);
        return;
      }
      
      // Показываем пользователю понятную ошибку
      throw new Error('Не удалось получить данные авторизации от Telegram. Попробуйте перезапустить приложение или обновить Telegram.');
    } catch (error: any) {
      console.error('❌ Telegram Mini App login failed:', error);
      
      // Показываем пользователю детальную информацию об ошибке
      if (window.Telegram?.WebApp?.showAlert) {
        window.Telegram.WebApp.showAlert(`Ошибка авторизации: ${error.message}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Обработка авторизации через Telegram Login Widget
  const handleTelegramWidgetAuth = async (telegramData: TelegramLoginData) => {
    setIsSubmitting(true);
    clearError();
    
    try {
      await telegramLogin(telegramData);
    } catch (error) {
      console.error('Telegram widget login failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Обработка ошибок Telegram Login Widget
  const handleTelegramWidgetError = (error: Error) => {
    console.error('Telegram widget error:', error);
  };

  // Ручной вход
  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.telegram_id || formData.telegram_id <= 0) {
      return;
    }
    
    setIsSubmitting(true);
    clearError();
    
    try {
      await login(formData);
    } catch (error) {
      console.error('Manual login failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Обработка изменений в форме
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'telegram_id' ? parseInt(value) || 0 : value
    }));
  };

  // Браузерный интерфейс авторизации - только для не-Mini App
  if (!environment.isTelegramMiniApp) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
        <div className="max-w-md w-full space-y-8">
          {/* Заголовок */}
          <div className="text-center">
            <div className="mx-auto h-12 w-12 bg-indigo-600 rounded-full flex items-center justify-center">
              <LogIn className="h-6 w-6 text-white" />
            </div>
            <h2 className="mt-6 text-3xl font-bold text-gray-900 dark:text-white">
              Вход в систему
            </h2>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Авторизация через браузер
            </p>
          </div>

          {/* Индикатор среды */}
          <div className="flex items-center justify-center space-x-2 text-sm">
            <Globe className="h-4 w-4 text-gray-600" />
            <span className="text-gray-600">Веб-браузер</span>
          </div>

          {/* Ошибка */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-4">
              <div className="flex">
                <AlertCircle className="h-5 w-5 text-red-400" />
                <div className="ml-3">
                  <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Форма авторизации */}
          <div className="bg-white dark:bg-gray-800 py-8 px-6 shadow-lg rounded-lg">
            {/* Telegram Login Widget для браузеров */}
            {loginMethod !== 'manual' && (
              <div className="space-y-6">
                <div className="text-center">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                    Нативная авторизация через Telegram
                  </h3>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                    Войдите одним кликом без ручного ввода данных
                  </p>
                </div>
                
                {import.meta.env.VITE_TELEGRAM_BOT_NAME ? (
                  <div className="flex justify-center">
                    <TelegramLoginWidget
                      botName={import.meta.env.VITE_TELEGRAM_BOT_NAME}
                      buttonSize="large"
                      cornerRadius={10}
                      requestAccess="write"
                      usePic={true}
                      lang="ru"
                      onAuthSuccess={handleTelegramWidgetAuth}
                      onAuthError={handleTelegramWidgetError}
                      className="telegram-login-container"
                    />
                  </div>
                ) : (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-center">
                      <AlertCircle className="h-5 w-5 text-yellow-400 mr-3" />
                      <div>
                        <p className="text-sm text-yellow-800 font-medium">
                          Конфигурация не завершена
                        </p>
                        <p className="text-xs text-yellow-700 mt-1">
                          Переменная VITE_TELEGRAM_BOT_NAME не настроена
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {isSubmitting && (
                  <div className="flex items-center justify-center">
                    <Loader2 className="animate-spin h-5 w-5 text-indigo-600 mr-2" />
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      Авторизация через Telegram...
                    </span>
                  </div>
                )}

                <div className="text-center">
                  <button
                    onClick={() => setLoginMethod('manual')}
                    className="text-sm text-indigo-600 hover:text-indigo-500"
                  >
                    Ввести данные вручную
                  </button>
                </div>
              </div>
            )}

            {/* Ручная авторизация для браузеров */}
            {loginMethod === 'manual' && (
              <form onSubmit={handleManualLogin} className="space-y-6">
                <div>
                  <label htmlFor="telegram_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Telegram ID *
                  </label>
                  <input
                    id="telegram_id"
                    name="telegram_id"
                    type="number"
                    required
                    value={formData.telegram_id || ''}
                    onChange={handleInputChange}
                    className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 placeholder-gray-500 dark:placeholder-gray-400 text-gray-900 dark:text-white bg-white dark:bg-gray-700 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                    placeholder="Введите ваш Telegram ID"
                  />
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Найти ID можно в боте @userinfobot
                  </p>
                </div>

                <div>
                  <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Username
                  </label>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    value={formData.username || ''}
                    onChange={handleInputChange}
                    className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 placeholder-gray-500 dark:placeholder-gray-400 text-gray-900 dark:text-white bg-white dark:bg-gray-700 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                    placeholder="@username (необязательно)"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="first_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Имя
                    </label>
                    <input
                      id="first_name"
                      name="first_name"
                      type="text"
                      value={formData.first_name || ''}
                      onChange={handleInputChange}
                      className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 placeholder-gray-500 dark:placeholder-gray-400 text-gray-900 dark:text-white bg-white dark:bg-gray-700 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                      placeholder="Имя"
                    />
                  </div>

                  <div>
                    <label htmlFor="last_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Фамилия
                    </label>
                    <input
                      id="last_name"
                      name="last_name"
                      type="text"
                      value={formData.last_name || ''}
                      onChange={handleInputChange}
                      className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 placeholder-gray-500 dark:placeholder-gray-400 text-gray-900 dark:text-white bg-white dark:bg-gray-700 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                      placeholder="Фамилия"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || isLoading || !formData.telegram_id}
                  className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting || isLoading ? (
                    <>
                      <Loader2 className="animate-spin -ml-1 mr-3 h-4 w-4" />
                      Вход...
                    </>
                  ) : (
                    'Войти'
                  )}
                </button>
              </form>
            )}

            {/* Переключение режима для браузеров */}
            {loginMethod === 'manual' && (
              <div className="mt-6 text-center">
                <button
                  onClick={() => setLoginMethod('telegram_widget')}
                  className="text-sm text-indigo-600 hover:text-indigo-500"
                >
                  Войти через Telegram
                </button>
              </div>
            )}
          </div>

          {/* Информация о безопасности */}
          <div className="text-center text-xs text-gray-500 dark:text-gray-400">
            <p>
              Ваши данные защищены и используются только для авторизации.
              <br />
              Система использует JWT токены для безопасной аутентификации.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Fallback для Mini App без пользователя - не должно происходить
  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 bg-red-600 rounded-full flex items-center justify-center">
            <AlertCircle className="h-6 w-6 text-white" />
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900 dark:text-white">
            Ошибка конфигурации
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Telegram Mini App запущен без данных пользователя
          </p>
        </div>
        
        <div className="bg-white dark:bg-gray-800 py-8 px-6 shadow-lg rounded-lg">
          <div className="text-center space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Это не должно происходить в нормальных условиях.
              Пожалуйста, перезапустите приложение.
            </p>
            
            <button
              onClick={() => {
                if (window.Telegram?.WebApp) {
                  window.Telegram.WebApp.close();
                } else {
                  window.location.reload();
                }
              }}
              className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
            >
              Перезапустить приложение
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}