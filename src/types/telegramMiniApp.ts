/**
 * Типы для нативной работы с Telegram Mini Apps
 * Основаны на официальной документации Telegram Mini Apps API
 */

// Основные данные пользователя из initData
export interface TelegramInitDataUser {
  id: number;
  is_bot?: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  added_to_attachment_menu?: boolean;
  allows_write_to_pm?: boolean;
  photo_url?: string;
}

// Данные чата из initData
export interface TelegramInitDataChat {
  id: number;
  type: 'group' | 'supergroup' | 'channel';
  title: string;
  username?: string;
  photo_url?: string;
}

// Полная структура initData
export interface TelegramInitData {
  query_id?: string;
  user?: TelegramInitDataUser;
  receiver?: TelegramInitDataUser;
  chat?: TelegramInitDataChat;
  chat_type?: string;
  chat_instance?: string;
  start_param?: string;
  can_send_after?: number;
  auth_date: number;
  hash: string;
}

// Parsed initData для валидации
export interface ParsedInitData {
  [key: string]: string | number | boolean;
  auth_date: number;
  hash: string;
}

// Результат валидации initData
export interface InitDataValidationResult {
  isValid: boolean;
  user?: TelegramInitDataUser;
  chat?: TelegramInitDataChat;
  authDate: Date;
  error?: string;
}

// Конфигурация для валидации
export interface TelegramMiniAppConfig {
  botToken: string;
  maxAuthAge?: number; // в секундах, по умолчанию 86400 (24 часа)
}

// Типы для авторизации через initData
export interface TelegramMiniAppAuthRequest {
  initData: string;
  startParam?: string;
}

export interface TelegramMiniAppAuthResponse {
  success: boolean;
  message: string;
  data?: {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    token_type: string;
    user: {
      id: number;
      telegram_id: number;
      username?: string;
      first_name: string;
      last_name?: string;
      is_premium?: boolean;
      language_code?: string;
      points: number;
      joined_at: string;
      roles: Array<{
        name: string;
        level: number;
      }>;
      permissions: string[];
      max_role_level: number;
    };
  };
  error?: string;
  code?: string;
}

// Интерфейс для Telegram WebApp (совместимый с существующими типами)
export interface TelegramMiniAppWebApp {
  initData: string;
  initDataUnsafe: {
    query_id?: string;
    user?: TelegramInitDataUser;
    receiver?: TelegramInitDataUser;
    chat?: TelegramInitDataChat;
    chat_type?: string;
    chat_instance?: string;
    start_param?: string;
    can_send_after?: number;
    auth_date?: number;
    hash?: string;
  };
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: {
    bg_color?: string;
    text_color?: string;
    hint_color?: string;
    link_color?: string;
    button_color?: string;
    button_text_color?: string;
    secondary_bg_color?: string;
  };
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  headerColor: string;
  backgroundColor: string;
  isClosingConfirmationEnabled: boolean;
  BackButton: {
    isVisible: boolean;
    onClick(callback: () => void): void;
    offClick(callback: () => void): void;
    show(): void;
    hide(): void;
  };
  MainButton: {
    text: string;
    color: string;
    textColor: string;
    isVisible: boolean;
    isActive: boolean;
    isProgressVisible: boolean;
    setText(text: string): void;
    onClick(callback: () => void): void;
    offClick(callback: () => void): void;
    show(): void;
    hide(): void;
    enable(): void;
    disable(): void;
    showProgress(leaveActive?: boolean): void;
    hideProgress(): void;
    setParams(params: {
      text?: string;
      color?: string;
      text_color?: string;
      is_active?: boolean;
      is_visible?: boolean;
    }): void;
  };
  HapticFeedback: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
    selectionChanged(): void;
  };
  ready(): void;
  expand(): void;
  close(): void;
  sendData(data: string): void;
  switchInlineQuery(query: string, choose_chat_types?: string[]): void;
  openLink(url: string, options?: { try_instant_view?: boolean }): void;
  openTelegramLink(url: string): void;
  openInvoice(url: string, callback?: (status: string) => void): void;
  showPopup(params: {
    title?: string;
    message: string;
    buttons?: Array<{
      id?: string;
      type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive';
      text: string;
    }>;
  }, callback?: (buttonId: string) => void): void;
  showAlert(message: string, callback?: () => void): void;
  showConfirm(message: string, callback?: (confirmed: boolean) => void): void;
  showScanQrPopup(params: {
    text?: string;
  }, callback?: (text: string) => void): void;
  closeScanQrPopup(): void;
  readTextFromClipboard(callback?: (text: string) => void): void;
  requestWriteAccess(callback?: (granted: boolean) => void): void;
  requestContact(callback?: (granted: boolean) => void): void;
  onEvent(eventType: string, eventHandler: () => void): void;
  offEvent(eventType: string, eventHandler: () => void): void;
}

// Утилитарные типы для работы с initData
export type InitDataField = keyof Omit<TelegramInitData, 'hash'>;

export interface InitDataParser {
  parse(initDataString: string): ParsedInitData | null;
  validate(initData: ParsedInitData, botToken: string): InitDataValidationResult;
  extractUser(initData: ParsedInitData): TelegramInitDataUser | null;
  extractChat(initData: ParsedInitData): TelegramInitDataChat | null;
}

// Константы для валидации
export const TELEGRAM_MINI_APP_CONSTANTS = {
  MAX_AUTH_AGE_SECONDS: 86400, // 24 часа
  REQUIRED_FIELDS: ['auth_date', 'hash'] as const,
  HASH_ALGORITHM: 'sha256' as const,
  HMAC_ALGORITHM: 'sha256' as const,
} as const;