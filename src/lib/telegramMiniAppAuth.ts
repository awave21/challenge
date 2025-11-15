/**
 * Клиентская библиотека для нативной авторизации в Telegram Mini Apps
 * Использует window.Telegram.WebApp.initData для безопасной аутентификации
 */

import type {
  TelegramInitData,
  TelegramInitDataUser,
  TelegramInitDataChat,
  ParsedInitData,
  InitDataValidationResult,
  TelegramMiniAppAuthRequest,
  TelegramMiniAppAuthResponse,
  TelegramMiniAppWebApp
} from '../types/telegramMiniApp';

/**
 * Основной класс для работы с Telegram Mini App авторизацией
 */
export class TelegramMiniAppAuth {
  private static instance: TelegramMiniAppAuth;
  private webApp: TelegramMiniAppWebApp | null = null;
  private isInitialized = false;

  private constructor() {
    this.initialize();
  }

  /**
   * Получение информации о текущем состоянии инициализации
   */
  public getInitializationStatus(): { isInitialized: boolean; hasWebApp: boolean; hasInitData: boolean; hasUserData: boolean } {
    return {
      isInitialized: this.isInitialized,
      hasWebApp: !!this.webApp,
      hasInitData: !!this.webApp?.initData,
      hasUserData: !!(this.webApp?.initDataUnsafe?.user)
    };
  }

  /**
   * Singleton pattern для единственного экземпляра
   */
  public static getInstance(): TelegramMiniAppAuth {
    if (!TelegramMiniAppAuth.instance) {
      TelegramMiniAppAuth.instance = new TelegramMiniAppAuth();
    }
    return TelegramMiniAppAuth.instance;
  }

  /**
   * Инициализация Telegram WebApp
   */
  private initialize(): void {
    if (typeof window === 'undefined') {
      console.warn('TelegramMiniAppAuth: Window object not available (SSR environment)');
      return;
    }

    if (!window.Telegram?.WebApp) {
      console.error('❌ КРИТИЧЕСКАЯ ОШИБКА: Telegram WebApp API недоступен!');
      console.log('🔍 Возможные причины:');
      console.log('1. Приложение запущено не в Telegram');
      console.log('2. Не подключен скрипт https://telegram.org/js/telegram-web-app.js');
      console.log('3. Домен не настроен в BotFather');
      return;
    }

    this.webApp = window.Telegram.WebApp as TelegramMiniAppWebApp;
    
    try {
      // КРИТИЧЕСКИ ВАЖНО: Принудительная инициализация
      this.webApp.ready();
      this.webApp.expand();
      
      // Ждем полной инициализации
      setTimeout(() => {
        this.isInitialized = true;
        
        console.log('✅ Telegram Mini App initialized successfully');
        console.log('📱 Platform:', this.webApp?.platform);
        console.log('🎨 Color scheme:', this.webApp?.colorScheme);
        console.log('📏 Viewport height:', this.webApp?.viewportHeight);
        console.log('🔍 Version:', this.webApp?.version);
        console.log('🌐 initData length:', this.webApp?.initData?.length || 0);
        
        // ДИАГНОСТИКА: Проверяем все доступные данные
        if (this.webApp?.initData) {
          console.log('✅ initData доступны');
        } else {
          console.error('❌ initData ПУСТЫЕ - основная причина проблемы!');
          console.log('🔍 Проверьте:');
          console.log('1. Настроен ли домен в BotFather через /setmenubutton или /newapp');
          console.log('2. Используется ли HTTPS');
          console.log('3. Корректный ли URL в настройках бота');
        }
        
        if (this.webApp?.initDataUnsafe?.user) {
          console.log('👤 User data available:', {
            id: this.webApp.initDataUnsafe.user.id,
            first_name: this.webApp.initDataUnsafe.user.first_name,
            username: this.webApp.initDataUnsafe.user.username
          });
        } else {
          console.error('❌ User data недоступны');
        }
      }, 100);
      
    } catch (error) {
      console.error('❌ Failed to initialize Telegram WebApp:', error);
    }
  }

  /**
   * Проверка доступности Telegram Mini App
   */
  public isTelegramMiniApp(): boolean {
    return this.isInitialized && this.webApp !== null;
  }

  /**
   * Получение сырых initData от Telegram
   */
  public getInitData(): string | null {
    if (!this.isTelegramMiniApp() || !this.webApp) {
      console.warn('TelegramMiniAppAuth: WebApp not available');
      return null;
    }

    const initData = this.webApp.initData;
    
    if (!initData) {
      console.error('❌ TelegramMiniAppAuth: initData is empty - это основная причина мелькающего экрана!');
      console.log('🔍 Диагностика WebApp:', {
        platform: this.webApp.platform,
        version: this.webApp.version,
        isExpanded: this.webApp.isExpanded,
        viewportHeight: this.webApp.viewportHeight,
        colorScheme: this.webApp.colorScheme
      });
      return null;
    }

    console.log('✅ Raw initData получены, длина:', initData.length);
    console.log('🔍 Первые 100 символов initData:', initData.substring(0, 100) + '...');
    return initData;
  }

  /**
   * Получение небезопасных данных (только для отладки)
   */
  public getInitDataUnsafe(): TelegramInitData | null {
    if (!this.isTelegramMiniApp() || !this.webApp) {
      return null;
    }

    const unsafe = this.webApp.initDataUnsafe;
    
    if (!unsafe || !unsafe.auth_date) {
      console.warn('TelegramMiniAppAuth: initDataUnsafe is incomplete');
      return null;
    }

    return {
      query_id: unsafe.query_id,
      user: unsafe.user,
      receiver: unsafe.receiver,
      chat: unsafe.chat,
      chat_type: unsafe.chat_type,
      chat_instance: unsafe.chat_instance,
      start_param: unsafe.start_param,
      can_send_after: unsafe.can_send_after,
      auth_date: unsafe.auth_date,
      hash: unsafe.hash || ''
    };
  }

  /**
   * Парсинг initData строки в объект
   */
  public parseInitData(initDataString: string): ParsedInitData | null {
    try {
      const params = new URLSearchParams(initDataString);
      const parsed: ParsedInitData = {
        auth_date: 0,
        hash: ''
      };

      for (const [key, value] of params.entries()) {
        if (key === 'user' || key === 'receiver' || key === 'chat') {
          try {
            parsed[key] = JSON.parse(decodeURIComponent(value));
          } catch {
            parsed[key] = value;
          }
        } else if (key === 'auth_date' || key === 'can_send_after') {
          parsed[key] = parseInt(value, 10);
        } else {
          parsed[key] = value;
        }
      }

      // Проверка обязательных полей
      if (!parsed.auth_date || !parsed.hash) {
        console.error('TelegramMiniAppAuth: Missing required fields in initData');
        return null;
      }

      return parsed;
    } catch (error) {
      console.error('TelegramMiniAppAuth: Failed to parse initData:', error);
      return null;
    }
  }

  /**
   * Извлечение данных пользователя из initData
   */
  public extractUser(initData: ParsedInitData): TelegramInitDataUser | null {
    if (!initData.user || typeof initData.user !== 'object') {
      return null;
    }

    const user = initData.user as any;
    
    return {
      id: user.id,
      is_bot: user.is_bot,
      first_name: user.first_name,
      last_name: user.last_name,
      username: user.username,
      language_code: user.language_code,
      is_premium: user.is_premium,
      added_to_attachment_menu: user.added_to_attachment_menu,
      allows_write_to_pm: user.allows_write_to_pm,
      photo_url: user.photo_url
    };
  }

  /**
   * Извлечение данных чата из initData
   */
  public extractChat(initData: ParsedInitData): TelegramInitDataChat | null {
    if (!initData.chat || typeof initData.chat !== 'object') {
      return null;
    }

    const chat = initData.chat as any;
    
    return {
      id: chat.id,
      type: chat.type,
      title: chat.title,
      username: chat.username,
      photo_url: chat.photo_url
    };
  }

  /**
   * Проверка актуальности данных авторизации
   */
  public isAuthDataValid(authDate: number, maxAgeSeconds: number = 86400): boolean {
    const now = Math.floor(Date.now() / 1000);
    const age = now - authDate;
    
    if (age < 0) {
      console.warn('TelegramMiniAppAuth: Auth date is in the future');
      return false;
    }
    
    if (age > maxAgeSeconds) {
      console.warn(`TelegramMiniAppAuth: Auth data is too old (${age}s > ${maxAgeSeconds}s)`);
      return false;
    }
    
    return true;
  }

  /**
   * Выполнение авторизации через initData
   */
  public async authenticate(): Promise<TelegramMiniAppAuthResponse> {
    try {
      // Получение initData
      const initDataString = this.getInitData();
      
      if (!initDataString) {
        throw new Error('initData недоступен');
      }

      // Парсинг данных
      const parsedData = this.parseInitData(initDataString);
      
      if (!parsedData) {
        throw new Error('Не удалось распарсить initData');
      }

      // Проверка актуальности
      if (!this.isAuthDataValid(parsedData.auth_date)) {
        throw new Error('Данные авторизации устарели');
      }

      // Извлечение пользователя
      const user = this.extractUser(parsedData);
      
      if (!user) {
        throw new Error('Данные пользователя недоступны');
      }

      console.log('🔐 Authenticating user:', user.id, user.first_name);

      // Отправка на сервер для валидации
      const authRequest: TelegramMiniAppAuthRequest = {
        initData: initDataString,
        startParam: parsedData.start_param as string
      };

      const response = await fetch('/api/auth/telegram-miniapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `TMA ${initDataString}`
        },
        body: JSON.stringify(authRequest)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}`);
      }

      const result: TelegramMiniAppAuthResponse = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Ошибка авторизации');
      }

      console.log('✅ Authentication successful for user:', result.data?.user.telegram_id);
      
      return result;

    } catch (error: any) {
      console.error('❌ Authentication failed:', error.message);
      
      return {
        success: false,
        message: 'Ошибка авторизации',
        error: error.message,
        code: 'AUTH_FAILED'
      };
    }
  }

  /**
   * Получение информации о теме
   */
  public getThemeParams() {
    if (!this.webApp) return null;
    
    return {
      colorScheme: this.webApp.colorScheme,
      themeParams: this.webApp.themeParams,
      headerColor: this.webApp.headerColor,
      backgroundColor: this.webApp.backgroundColor
    };
  }

  /**
   * Показ уведомления пользователю
   */
  public showAlert(message: string): Promise<void> {
    return new Promise((resolve) => {
      if (this.webApp) {
        this.webApp.showAlert(message, resolve);
      } else {
        alert(message);
        resolve();
      }
    });
  }

  /**
   * Показ подтверждения пользователю
   */
  public showConfirm(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.webApp) {
        this.webApp.showConfirm(message, resolve);
      } else {
        resolve(confirm(message));
      }
    });
  }

  /**
   * Закрытие Mini App
   */
  public close(): void {
    if (this.webApp) {
      this.webApp.close();
    }
  }

  /**
   * Настройка кнопки "Назад"
   */
  public setupBackButton(callback: () => void): void {
    if (this.webApp?.BackButton) {
      this.webApp.BackButton.onClick(callback);
      this.webApp.BackButton.show();
    }
  }

  /**
   * Скрытие кнопки "Назад"
   */
  public hideBackButton(): void {
    if (this.webApp?.BackButton) {
      this.webApp.BackButton.hide();
    }
  }

  /**
   * Настройка главной кнопки
   */
  public setupMainButton(text: string, callback: () => void): void {
    if (this.webApp?.MainButton) {
      this.webApp.MainButton.setText(text);
      this.webApp.MainButton.onClick(callback);
      this.webApp.MainButton.show();
    }
  }

  /**
   * Скрытие главной кнопки
   */
  public hideMainButton(): void {
    if (this.webApp?.MainButton) {
      this.webApp.MainButton.hide();
    }
  }

  /**
   * Тактильная обратная связь
   */
  public hapticFeedback(type: 'impact' | 'notification' | 'selection', style?: string): void {
    if (!this.webApp?.HapticFeedback) return;

    switch (type) {
      case 'impact':
        this.webApp.HapticFeedback.impactOccurred(style as any || 'medium');
        break;
      case 'notification':
        this.webApp.HapticFeedback.notificationOccurred(style as any || 'success');
        break;
      case 'selection':
        this.webApp.HapticFeedback.selectionChanged();
        break;
    }
  }
}

// Экспорт singleton экземпляра
export const telegramMiniAppAuth = TelegramMiniAppAuth.getInstance();

// Утилитарные функции для быстрого доступа
export const TelegramMiniAppUtils = {
  /**
   * Проверка запуска в Telegram Mini App
   */
  isTelegramMiniApp: (): boolean => {
    return telegramMiniAppAuth.isTelegramMiniApp();
  },

  /**
   * Получение данных пользователя (небезопасно, только для UI)
   */
  getUser: (): TelegramInitDataUser | null => {
    const unsafe = telegramMiniAppAuth.getInitDataUnsafe();
    return unsafe?.user || null;
  },

  /**
   * Получение темы приложения
   */
  getTheme: () => {
    return telegramMiniAppAuth.getThemeParams();
  },

  /**
   * Быстрая авторизация
   */
  authenticate: (): Promise<TelegramMiniAppAuthResponse> => {
    return telegramMiniAppAuth.authenticate();
  }
};