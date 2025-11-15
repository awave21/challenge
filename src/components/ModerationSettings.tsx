import React, { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  RotateCcw,
  Shield,
  Clock,
  AlertTriangle,
  MessageSquare,
  Users,
  Zap,
  Loader,
  Info,
  CheckCircle,
  XCircle,
  Eye,
  BarChart3,
  Database,
  Key,
} from 'lucide-react';
import { moderationApi } from '../lib/moderationApi';
import type { ModerationSettings } from '../types/telegram';

interface ModerationSettingsProps {}

interface AvailableModel {
  id: string;
  name: string;
  provider: string;
  description?: string;
  context_length?: number | null;
  pricing?: any;
}

interface SettingConfig {
  key: string;
  label: string;
  description: string;
  type: 'string' | 'number' | 'boolean' | 'json' | 'model_select';
  category: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  defaultValue: string;
  validation?: (value: string) => boolean;
  options?: { value: string; label: string }[];
}

const SETTING_CONFIGS: SettingConfig[] = [
  // Основные настройки
  {
    key: 'auto_moderation_enabled',
    label: 'Автоматическая модерация',
    description: 'Включить автоматическую обработку сообщений с удалением, блокировкой и предупреждениями',
    type: 'boolean',
    category: 'general',
    icon: Zap,
    defaultValue: 'true'
  },
  {
    key: 'admin_notification_enabled',
    label: 'Уведомления админа',
    description: 'Отправлять уведомления администратору в Telegram',
    type: 'boolean',
    category: 'general',
    icon: MessageSquare,
    defaultValue: 'true'
  },
  {
    key: 'whitelist_bypass_enabled',
    label: 'Обход белого списка',
    description: 'Разрешить пользователям из белого списка обходить модерацию',
    type: 'boolean',
    category: 'general',
    icon: Users,
    defaultValue: 'true'
  },
  {
    key: 'auto_action_severity_threshold',
    label: 'Порог серьезности для автодействий',
    description: 'Минимальная серьезность для автоматических действий (1-10). Рекомендуется 7 для серьезных нарушений',
    type: 'number',
    category: 'general',
    icon: BarChart3,
    defaultValue: '7',
    validation: (value) => {
      const num = parseInt(value);
      return !isNaN(num) && num >= 1 && num <= 10;
    }
  },


  // Настройки автоматических действий
  {
    key: 'auto_delete_messages',
    label: 'Автоматическое удаление сообщений',
    description: 'Автоматически удалять сообщения нарушителей',
    type: 'boolean',
    category: 'actions',
    icon: AlertTriangle,
    defaultValue: 'true'
  },
  {
    key: 'auto_mute_users',
    label: 'Автоматическая блокировка пользователей',
    description: 'Автоматически блокировать пользователей при нарушениях',
    type: 'boolean',
    category: 'actions',
    icon: Shield,
    defaultValue: 'true'
  },
  {
    key: 'auto_mute_duration_minutes',
    label: 'Длительность блокировки (минуты)',
    description: 'Длительность автоматической блокировки в минутах',
    type: 'number',
    category: 'actions',
    icon: Clock,
    defaultValue: '60',
    validation: (value) => {
      const num = parseInt(value);
      return !isNaN(num) && num >= 1 && num <= 10080; // до 7 дней
    }
  },
  {
    key: 'send_user_warnings',
    label: 'Отправлять предупреждения пользователям',
    description: 'Отправлять предупреждения пользователям о нарушениях',
    type: 'boolean',
    category: 'actions',
    icon: MessageSquare,
    defaultValue: 'true'
  },
  {
    key: 'warning_message_template',
    label: 'Шаблон предупреждения',
    description: 'Шаблон сообщения-предупреждения пользователю. Используйте {reason} для причины нарушения',
    type: 'string',
    category: 'actions',
    icon: MessageSquare,
    defaultValue: 'Ваше сообщение нарушает правила сообщества и было удалено. Причина: {reason}. При повторных нарушениях вы можете быть заблокированы.'
  },

  // Настройки уведомлений
  {
    key: 'notification_min_severity',
    label: 'Минимальная серьезность для уведомлений',
    description: 'Минимальный уровень серьезности для отправки уведомлений (1-3)',
    type: 'number',
    category: 'notifications',
    icon: MessageSquare,
    defaultValue: '2',
    validation: (value) => {
      const num = parseInt(value);
      return !isNaN(num) && num >= 1 && num <= 3;
    }
  },

  // Настройки AI модерации
  {
    key: 'ai_moderation_enabled',
    label: 'AI модерация',
    description: 'Использовать искусственный интеллект для модерации',
    type: 'boolean',
    category: 'ai',
    icon: Zap,
    defaultValue: 'false'
  },
  {
    key: 'proxyapi_token',
    label: 'ProxyAPI токен',
    description: 'API ключ для доступа к 307 AI моделям через ProxyAPI',
    type: 'string',
    category: 'ai',
    icon: Settings,
    defaultValue: ''
  },
  {
    key: 'ai_moderation_model',
    label: 'AI модель для модерации',
    description: 'Единая AI модель для всех типов модерации (спам, контент, нарушения)',
    type: 'model_select',
    category: 'ai',
    icon: Zap,
    defaultValue: 'anthropic/claude-3-5-sonnet-latest'
  },
  {
    key: 'ai_model_temperature',
    label: 'Температура модели',
    description: 'Креативность AI ответов (0.0 - строго, 1.0 - креативно)',
    type: 'string',
    category: 'ai',
    icon: Settings,
    defaultValue: '0.1',
    validation: (value) => {
      const num = parseFloat(value);
      return !isNaN(num) && num >= 0.0 && num <= 1.0;
    }
  },
  {
    key: 'ai_max_tokens',
    label: 'Максимум токенов',
    description: 'Максимальное количество токенов в ответе AI (50-500)',
    type: 'string',
    category: 'ai',
    icon: Settings,
    defaultValue: '150',
    validation: (value) => {
      const num = parseInt(value);
      return !isNaN(num) && num >= 50 && num <= 500;
    }
  }
];

const CATEGORIES = {
  general: { label: 'Основные', icon: Settings },
  actions: { label: 'Действия', icon: AlertTriangle },
  notifications: { label: 'Уведомления', icon: MessageSquare },
  ai: { label: 'AI Модерация', icon: Zap }
};

export function ModerationSettings({}: ModerationSettingsProps) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('general');
  const [hasChanges, setHasChanges] = useState(false);
  const [availableModels, setAvailableModels] = useState<AvailableModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  
  // Состояние для валидации токена
  const [tokenValidation, setTokenValidation] = useState<{
    isValid: boolean | null;
    error: string | null;
    testing: boolean;
  }>({ isValid: null, error: null, testing: false });
  
  // Состояние для статистики API
  const [apiStats, setApiStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  
  // Состояние для статуса подключения
  const [connectionStatus, setConnectionStatus] = useState<{
    isConnected: boolean | null;
    lastCheck: string | null;
    responseTime: number | null;
    error: string | null;
    checking: boolean;
  }>({ isConnected: null, lastCheck: null, responseTime: null, error: null, checking: false });

  useEffect(() => {
    loadSettings();
    loadAvailableModels();
  }, []);

  // Загружаем статистику API и проверяем статус подключения когда переключаемся на AI категорию
  useEffect(() => {
    if (activeCategory === 'ai') {
      loadApiStats();
      checkConnectionStatus();
    }
  }, [activeCategory]);

  // Fallback список популярных моделей если API недоступен
  const FALLBACK_MODELS: AvailableModel[] = [
    { id: 'anthropic/claude-3-5-sonnet-latest', name: 'Claude 3.5 Sonnet (Latest)', provider: 'anthropic', description: 'Самая мощная модель Claude для сложных задач' },
    { id: 'anthropic/claude-3-5-haiku-latest', name: 'Claude 3.5 Haiku (Latest)', provider: 'anthropic', description: 'Быстрая и экономичная модель Claude' },
    { id: 'openai/gpt-4o', name: 'GPT-4o', provider: 'openai', description: 'Мультимодальная модель OpenAI' },
    { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', provider: 'openai', description: 'Компактная версия GPT-4o' },
    { id: 'meta-llama/llama-3.1-8b-instruct:free', name: 'Llama 3.1 8B (Free)', provider: 'meta', description: 'Бесплатная модель Meta' },
    { id: 'google/gemini-flash-1.5', name: 'Gemini Flash 1.5', provider: 'google', description: 'Быстрая модель Google' },
    { id: 'mistralai/mistral-7b-instruct:free', name: 'Mistral 7B (Free)', provider: 'mistral', description: 'Бесплатная модель Mistral' }
  ];

  const loadAvailableModels = async () => {
    try {
      setModelsLoading(true);
      
      // Сначала устанавливаем fallback модели, чтобы селектор всегда работал
      setAvailableModels(FALLBACK_MODELS);
      
      // Используем moderationApi для авторизованного запроса
      const data = await moderationApi.getAvailableModels();
      
      if (data.success && data.models && data.models.length > 0) {
        // Объединяем API модели с fallback, убираем дубликаты
        const combinedModels = [...FALLBACK_MODELS];
        data.models.forEach((apiModel: AvailableModel) => {
          if (!combinedModels.find(m => m.id === apiModel.id)) {
            combinedModels.push(apiModel);
          }
        });
        setAvailableModels(combinedModels);
        console.log(`✅ Loaded ${data.models.length} API models + ${FALLBACK_MODELS.length} fallback models`);
      } else {
        console.warn('API unavailable, using fallback models only:', data.error);
        // Fallback модели уже установлены выше
      }
    } catch (error) {
      console.error('Error loading available models, using fallback only:', error);
      // Fallback модели уже установлены выше
    } finally {
      setModelsLoading(false);
    }
  };

  const loadSettings = async () => {
    setLoading(true);
    try {
      console.log('🔧 FRONTEND: Loading moderation settings...');
      const data = await moderationApi.getSettings();
      const settingsMap: Record<string, string> = {};
      
      // Заполняем настройки из API
      data.forEach(setting => {
        settingsMap[setting.setting_key] = setting.setting_value;
        console.log(`📋 FRONTEND: Loaded setting ${setting.setting_key} = ${setting.setting_value} (type: ${setting.setting_type})`);
      });

      // Добавляем значения по умолчанию для отсутствующих настроек
      SETTING_CONFIGS.forEach(config => {
        if (!(config.key in settingsMap)) {
          console.warn(`⚠️ FRONTEND: Setting ${config.key} not found in API, using default: ${config.defaultValue}`);
          settingsMap[config.key] = config.defaultValue;
        }
      });

      setSettings(settingsMap);
      setHasChanges(false); // Сбрасываем флаг изменений после загрузки
      console.log(`✅ FRONTEND: Loaded ${Object.keys(settingsMap).length} settings, whitelist_bypass_enabled = ${settingsMap.whitelist_bypass_enabled}`);
    } catch (error: any) {
      console.error('❌ FRONTEND: Failed to load settings:', error);
      alert(`Ошибка загрузки настроек: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSettingChange = (key: string, value: string) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setHasChanges(true);
    
    // Сбрасываем валидацию токена при изменении
    if (key === 'proxyapi_token') {
      setTokenValidation({ isValid: null, error: null, testing: false });
    }
  };

  // Функция для валидации токена
  const validateToken = async (token: string) => {
    if (!token.trim()) {
      setTokenValidation({ isValid: false, error: 'Токен не может быть пустым', testing: false });
      return;
    }

    setTokenValidation({ isValid: null, error: null, testing: true });
    
    try {
      const result = await moderationApi.validateApiToken('proxyapi', token.trim());
      
      if (result.is_valid) {
        setTokenValidation({ isValid: true, error: null, testing: false });
      } else {
        setTokenValidation({
          isValid: false,
          error: result.error_message || 'Токен недействителен',
          testing: false
        });
      }
    } catch (error: any) {
      setTokenValidation({
        isValid: false,
        error: `Ошибка проверки: ${error.message}`,
        testing: false
      });
    }
  };

  // Функция для загрузки статистики API
  const loadApiStats = async () => {
    try {
      setStatsLoading(true);
      // Используем moderationApi для авторизованного запроса
      const data = await moderationApi.getApiUsageStats(7);
      setApiStats(data);
    } catch (error) {
      console.error('Failed to load API stats:', error);
    } finally {
      setStatsLoading(false);
    }
  };

  // Функция для проверки статуса подключения к ProxyAPI
  const checkConnectionStatus = async () => {
    setConnectionStatus(prev => ({ ...prev, checking: true }));
    
    try {
      const data = await moderationApi.getApiConnectionStatus();
      
      if (data && data.length > 0) {
        const proxyApiStatus = data[0];
        setConnectionStatus({
          isConnected: proxyApiStatus.is_connected,
          lastCheck: proxyApiStatus.last_check,
          responseTime: proxyApiStatus.response_time_ms ?? null,
          error: proxyApiStatus.error_message ?? null,
          checking: false
        });
      } else {
        setConnectionStatus({
          isConnected: false,
          lastCheck: new Date().toISOString(),
          responseTime: null,
          error: 'Нет данных о статусе подключения',
          checking: false
        });
      }
    } catch (error: any) {
      setConnectionStatus({
        isConnected: false,
        lastCheck: new Date().toISOString(),
        responseTime: null,
        error: `Ошибка проверки: ${error.message}`,
        checking: false
      });
    }
  };

  const handleSaveSetting = async (key: string) => {
    // Для boolean настроек используется отдельная логика в renderSettingInput
    const config = SETTING_CONFIGS.find(c => c.key === key);
    if (config?.type === 'boolean') {
      console.warn(`⚠️ FRONTEND: handleSaveSetting called for boolean setting ${key}, but boolean settings handle saving internally`);
      return;
    }

    setSaving(key);
    try {
      console.log(`🔧 FRONTEND: Saving setting ${key} = ${settings[key]}`);
      await moderationApi.updateSetting(key, settings[key]);
      setHasChanges(false);
      console.log(`✅ FRONTEND: Setting ${key} saved successfully`);
      
      // Если сохранили ProxyAPI токен, проверяем статус подключения
      if (key === 'proxyapi_token' && settings[key]) {
        setTimeout(() => {
          checkConnectionStatus();
        }, 1000); // Небольшая задержка для применения изменений
      }
    } catch (error: any) {
      console.error(`❌ FRONTEND: Failed to save setting ${key}:`, error);
      // Показываем пользователю конкретную ошибку
      alert(`Ошибка сохранения настройки "${key}": ${error.response?.data?.error || error.message}`);
    } finally {
      setSaving(null);
    }
  };

  const handleResetSetting = (key: string) => {
    const config = SETTING_CONFIGS.find(c => c.key === key);
    if (config) {
      handleSettingChange(key, config.defaultValue);
    }
  };

  const renderSettingInput = (config: SettingConfig) => {
    const value = settings[config.key] || config.defaultValue;
    const isValid = !config.validation || config.validation(value);

    switch (config.type) {
      case 'boolean':
        return (
          <div className="flex items-center">
            <button
              onClick={async () => {
                const newValue = value === 'true' ? 'false' : 'true';
                console.log(`🔧 FRONTEND: Toggling ${config.key} from ${value} to ${newValue}`);
                
                // Сначала устанавливаем состояние сохранения
                setSaving(config.key);
                
                try {
                  // Сохраняем в API
                  await moderationApi.updateSetting(config.key, newValue);
                  
                  // Только после успешного сохранения обновляем локальное состояние
                  setSettings(prev => ({ ...prev, [config.key]: newValue }));
                  setHasChanges(false);
                  console.log(`✅ FRONTEND: Setting ${config.key} saved successfully`);
                } catch (error: any) {
                  console.error(`❌ FRONTEND: Failed to save setting ${config.key}:`, error);
                  alert(`Ошибка сохранения настройки "${config.label}": ${error.response?.data?.error || error.message}`);
                } finally {
                  setSaving(null);
                }
              }}
              disabled={saving === config.key}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                value === 'true'
                  ? 'bg-blue-600'
                  : 'bg-neutral-200 dark:bg-neutral-700'
              } ${saving === config.key ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  value === 'true' ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className="ml-3 text-sm text-neutral-600 dark:text-neutral-400">
              {saving === config.key ? 'Сохранение...' : (value === 'true' ? 'Включено' : 'Отключено')}
            </span>
          </div>
        );

      case 'number':
        return (
          <input
            type="number"
            value={value}
            onChange={(e) => handleSettingChange(config.key, e.target.value)}
            className={`w-full max-w-32 sm:w-32 px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              isValid
                ? 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white'
                : 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-400'
            }`}
          />
        );

      case 'string':
        return (
          <div className="w-full max-w-64 sm:w-64">
            <input
              type="text"
              value={value}
              onChange={(e) => handleSettingChange(config.key, e.target.value)}
              placeholder={config.key === 'admin_chat_id' ? 'Например: -1001234567890' : ''}
              className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isValid
                  ? 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white'
                  : 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-400'
              }`}
            />
            {config.key === 'proxyapi_token' && value && (
              <div className="mt-2 flex items-center gap-2">
                {connectionStatus.checking ? (
                  <div className="flex items-center gap-2 text-sm text-neutral-500">
                    <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-500"></div>
                    Проверка подключения...
                  </div>
                ) : connectionStatus.isConnected === true ? (
                  <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                    <CheckCircle size={14} />
                    Подключение активно
                    {connectionStatus.responseTime && (
                      <span className="text-xs text-neutral-500">
                        ({connectionStatus.responseTime}ms)
                      </span>
                    )}
                  </div>
                ) : connectionStatus.isConnected === false ? (
                  <div className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
                    <XCircle size={14} />
                    Нет подключения
                    {connectionStatus.error && (
                      <span className="text-xs text-neutral-500" title={connectionStatus.error}>
                        (ошибка)
                      </span>
                    )}
                  </div>
                ) : null}
                {connectionStatus.lastCheck && (
                  <button
                    onClick={checkConnectionStatus}
                    disabled={connectionStatus.checking}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
                  >
                    Обновить
                  </button>
                )}
              </div>
            )}
          </div>
        );

      case 'model_select':
        return (
          <div className="w-full max-w-80 sm:w-80">
            {modelsLoading ? (
              <div className="flex items-center gap-2 px-3 py-2 text-sm text-neutral-500">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                Загрузка моделей...
              </div>
            ) : (
              <select
                value={value}
                onChange={(e) => handleSettingChange(config.key, e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Выберите модель...</option>
                {(() => {
                  // Группируем модели по провайдерам
                  const groupedModels = availableModels.reduce((acc, model) => {
                    const provider = model.provider || 'other';
                    if (!acc[provider]) acc[provider] = [];
                    acc[provider].push(model);
                    return acc;
                  }, {} as Record<string, AvailableModel[]>);

                  return Object.entries(groupedModels).map(([provider, models]) => (
                    <optgroup key={provider} label={provider.toUpperCase()}>
                      {models.map((model: AvailableModel) => (
                        <option key={model.id} value={model.id}>
                          {model.name} {model.description && `- ${model.description.slice(0, 50)}${model.description.length > 50 ? '...' : ''}`}
                        </option>
                      ))}
                    </optgroup>
                  ));
                })()}
              </select>
            )}
            {value && availableModels.find(m => m.id === value) && (
              <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Выбрано: <code className="bg-neutral-100 dark:bg-neutral-700 px-1 rounded">{value}</code>
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  const filteredConfigs = SETTING_CONFIGS.filter(config => config.category === activeCategory);

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-3 mb-6">
          <Settings className="h-6 w-6 text-blue-600" />
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
              Настройки модерации
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Конфигурация системы автоматической модерации
            </p>
          </div>
        </div>

        {/* Категории */}
        <div className="flex flex-wrap gap-2 mb-6">
          {Object.entries(CATEGORIES).map(([key, { label, icon: Icon }]) => (
            <button
              key={key}
              onClick={() => setActiveCategory(key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-colors min-h-touch ${
                activeCategory === key
                  ? 'bg-blue-500 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        {/* Настройки */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredConfigs.map((config) => {
              const Icon = config.icon;
              const isValid = !config.validation || config.validation(settings[config.key] || config.defaultValue);
              
              return (
                <div key={config.key} className="bg-neutral-50 dark:bg-neutral-800/50 rounded-xl p-4">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <Icon className="h-5 w-5 text-neutral-600 dark:text-neutral-400 mt-0.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium text-neutral-900 dark:text-white">
                            {config.label}
                          </h3>
                          {!isValid && (
                            <AlertTriangle className="h-4 w-4 text-red-500" />
                          )}
                        </div>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-3">
                          {config.description}
                        </p>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                          {renderSettingInput(config)}
                        </div>
                        {!isValid && (
                          <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                            Некорректное значение
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 flex-shrink-0 w-full sm:w-auto">
                      <button
                        onClick={() => handleResetSetting(config.key)}
                        className="p-2 rounded-lg text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors min-h-touch self-end sm:self-auto"
                        title="Сбросить к значению по умолчанию"
                      >
                        <RotateCcw size={16} />
                      </button>
                      {config.type !== 'boolean' && (
                        <button
                          onClick={() => handleSaveSetting(config.key)}
                          disabled={saving === config.key || !isValid}
                          className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors min-h-touch w-full sm:w-auto"
                        >
                          {saving === config.key ? (
                            <Loader size={14} className="animate-spin" />
                          ) : (
                            <Save size={14} />
                          )}
                          Сохранить
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Информационное сообщение */}
        <div className="mt-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
            <div>
              <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-1">
                Важная информация
              </h4>
              <p className="text-sm text-blue-800 dark:text-blue-200">
                Изменения настроек применяются немедленно после сохранения. 
                Рекомендуется тестировать новые настройки на небольшой группе пользователей 
                перед применением в продакшене.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}