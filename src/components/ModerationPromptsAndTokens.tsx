import React, { useState, useEffect } from 'react';
import {
  Edit2,
  Save,
  X,
  Plus,
  AlertTriangle,
  Key,
  Eye,
  EyeOff,
  Trash2,
  CheckCircle,
  XCircle,
  Loader,
  Info,
  Zap,
  MessageSquare
} from 'lucide-react';
import { moderationApi as apiClient } from '../lib/apiClient';
import { moderationApi } from '../lib/moderationApi';
import type { ModerationApiToken, ModerationApiConnectionStatus } from '../types/telegram';

interface ModerationPrompt {
  id: number;
  provider: string;
  prompt_type: string;
  content: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface AvailableModel {
  id: string;
  name: string;
  provider: string;
  description: string;
  context_length: number | null;
  pricing: any;
}

interface AvailableModelsResponse {
  success: boolean;
  models: AvailableModel[];
  total: number;
  providers: string[];
  error?: string;
}

const API_PROVIDERS = [
  {
    id: 'proxyapi' as const,
    name: 'ProxyAPI OpenRouter',
    description: 'Доступ к множеству AI моделей через единый API - от $0.001 за 1K токенов',
    placeholder: 'pk-...',
    icon: '🚀',
    color: 'bg-blue-500'
  }
];

export function ModerationPromptsAndTokens() {
  // Состояние для промптов
  const [prompts, setPrompts] = useState<ModerationPrompt[]>([]);
  const [promptsLoading, setPromptsLoading] = useState(true);
  const [promptsError, setPromptsError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState('');

  // Состояние для токенов
  const [tokens, setTokens] = useState<ModerationApiToken[]>([]);
  const [connectionStatuses, setConnectionStatuses] = useState<ModerationApiConnectionStatus[]>([]);
  const [tokensLoading, setTokensLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [showTokens, setShowTokens] = useState<Record<string, boolean>>({});
  const [tokenInputs, setTokenInputs] = useState<Record<string, string>>({});

  // Состояние для моделей
  const [availableModels, setAvailableModels] = useState<AvailableModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);

  useEffect(() => {
    loadPrompts();
    loadTokens();
    loadConnectionStatuses();
  }, []);

  // Загружаем модели когда есть активный токен
  useEffect(() => {
    const proxyApiToken = tokens.find(t => t.provider === 'proxyapi' && t.is_active);
    if (proxyApiToken) {
      loadAvailableModels();
    }
  }, [tokens]);

  // Функции для промптов
  const loadPrompts = async () => {
    try {
      setPromptsLoading(true);
      const data = await apiClient.getPrompts();
      setPrompts(data);
      setPromptsError(null);
    } catch (err) {
      setPromptsError(err instanceof Error ? err.message : 'Неизвестная ошибка');
    } finally {
      setPromptsLoading(false);
    }
  };

  const handleEdit = (prompt: ModerationPrompt) => {
    setEditingId(prompt.id);
    setEditContent(prompt.content);
  };

  const handleSave = async (id: number) => {
    try {
      const prompt = prompts.find(p => p.id === id);
      if (!prompt) return;

      await apiClient.savePrompt(prompt.provider, prompt.prompt_type, editContent);
      await loadPrompts();
      setEditingId(null);
      setEditContent('');
    } catch (err) {
      setPromptsError(err instanceof Error ? err.message : 'Ошибка сохранения');
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditContent('');
  };


  // Функции для токенов
  const loadTokens = async () => {
    try {
      const data = await moderationApi.getApiTokens();
      setTokens(data);
      
      const inputs: Record<string, string> = {};
      API_PROVIDERS.forEach(provider => {
        inputs[provider.id] = '';
      });
      setTokenInputs(inputs);
    } catch (error: any) {
      console.error('Failed to load API tokens:', error);
    }
  };

  const loadConnectionStatuses = async () => {
    try {
      const statuses = await moderationApi.getApiConnectionStatus();
      setConnectionStatuses(statuses);
    } catch (error: any) {
      console.error('Failed to load connection statuses:', error);
    } finally {
      setTokensLoading(false);
    }
  };

  const handleSaveToken = async (provider: 'proxyapi') => {
    const token = tokenInputs[provider];
    if (!token.trim()) return;

    setSaving(provider);
    try {
      await moderationApi.saveApiToken({
        provider,
        token: token.trim(),
        description: `${API_PROVIDERS.find(p => p.id === provider)?.name} API токен`
      });
      
      await loadTokens();
      await loadConnectionStatuses();
      setTokenInputs(prev => ({ ...prev, [provider]: '' }));
      
      console.log(`✅ API токен для ${provider} сохранен`);
    } catch (error: any) {
      console.error(`❌ Ошибка сохранения токена для ${provider}:`, error);
      alert(`Ошибка сохранения токена: ${error.response?.data?.error || error.message}`);
    } finally {
      setSaving(null);
    }
  };

  const handleDeleteToken = async (id: number, provider: string) => {
    if (!confirm(`Удалить API токен для ${provider}?`)) return;

    try {
      await moderationApi.deleteApiToken(id);
      await loadTokens();
      await loadConnectionStatuses();
      console.log(`✅ API токен для ${provider} удален`);
    } catch (error: any) {
      console.error(`❌ Ошибка удаления токена:`, error);
      alert(`Ошибка удаления токена: ${error.response?.data?.error || error.message}`);
    }
  };

  const handleTestConnection = async (provider: 'proxyapi') => {
    setTesting(provider);
    try {
      const status = await moderationApi.testApiConnection(provider);
      setConnectionStatuses(prev => 
        prev.map(s => s.provider === provider ? status : s)
      );
      console.log(`🔍 Тест соединения для ${provider}:`, status);
    } catch (error: any) {
      console.error(`❌ Ошибка тестирования ${provider}:`, error);
    } finally {
      setTesting(null);
    }
  };

  // Вспомогательные функции
  const getProviderColor = (provider: string) => {
    const colors = {
      proxyapi: 'bg-blue-100 text-blue-800 border-blue-200',
      local: 'bg-gray-100 text-gray-800 border-gray-200'
    };
    return colors[provider as keyof typeof colors] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getConnectionStatus = (provider: string) => {
    return connectionStatuses.find(s => s.provider === provider);
  };

  const getExistingToken = (provider: string) => {
    return tokens.find(t => t.provider === provider);
  };

  const toggleShowToken = (provider: string) => {
    setShowTokens(prev => ({ ...prev, [provider]: !prev[provider] }));
  };

  // Функция для загрузки доступных моделей
  const loadAvailableModels = async () => {
    try {
      setModelsLoading(true);
      setModelsError(null);
      
      const response = await fetch('/api/moderation/available-models');
      const data: AvailableModelsResponse = await response.json();
      
      if (data.success) {
        setAvailableModels(data.models);
      } else {
        setModelsError(data.error || 'Ошибка загрузки моделей');
        setAvailableModels([]);
      }
    } catch (error: any) {
      console.error('Failed to load available models:', error);
      setModelsError('Ошибка соединения с API');
      setAvailableModels([]);
    } finally {
      setModelsLoading(false);
    }
  };

  // Проверяем, есть ли активное соединение
  const hasActiveConnection = () => {
    const existingToken = getExistingToken('proxyapi');
    // Соединение активно если есть активный токен
    // Не полагаемся на connectionStatus, так как тестирование может не работать из-за аутентификации
    return existingToken && existingToken.is_active;
  };

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-3 mb-6">
          <MessageSquare className="h-6 w-6 text-blue-600" />
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
              Промпты и API токены модерации
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Управление системными инструкциями и токенами для внешних AI сервисов
            </p>
          </div>
          {/* Показываем статус только если соединение активно */}
          {hasActiveConnection() && (
            <div className="ml-auto flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
              <CheckCircle size={12} />
              Активно
            </div>
          )}
        </div>

        {/* API токен и настройка */}
        <div className="space-y-6">
          {/* Информация о токенах */}
          <div className="mb-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
              <div>
                <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-1">
                  Безопасность токенов
                </h4>
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  Токены хранятся в зашифрованном виде. Для безопасности отображаются только последние 4 символа.
                  Используйте токены только с необходимыми правами доступа.
                </p>
              </div>
            </div>
          </div>

          {tokensLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Единый провайдер ProxyAPI */}
              <div className="bg-neutral-50 dark:bg-neutral-800/50 rounded-xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-500 flex items-center justify-center text-white text-lg">
                      🚀
                    </div>
                    <div>
                      <h3 className="font-semibold text-neutral-900 dark:text-white">
                        ProxyAPI OpenRouter
                      </h3>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400">
                        Доступ к множеству AI моделей через единый API - от $0.001 за 1K токенов
                      </p>
                    </div>
                  </div>
                </div>

                {/* Существующий токен */}
                {(() => {
                  const existingToken = getExistingToken('proxyapi');
                  const connectionStatus = getConnectionStatus('proxyapi');
                  const isTesting = testing === 'proxyapi';
                  
                  return existingToken && (
                    <div className="mb-4 p-3 bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-neutral-600 dark:text-neutral-400">
                            Текущий токен:
                          </span>
                          <code className="text-sm font-mono bg-neutral-100 dark:bg-neutral-700 px-2 py-1 rounded">
                            {showTokens['proxyapi'] ? existingToken.token : `***${existingToken.token?.slice(-4) || '****'}`}
                          </code>
                          <button
                            onClick={() => toggleShowToken('proxyapi')}
                            className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-600 rounded"
                          >
                            {showTokens['proxyapi'] ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleTestConnection('proxyapi')}
                            disabled={isTesting}
                            className="flex items-center gap-1 px-3 py-1 text-xs bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white rounded-lg transition-colors"
                          >
                            {isTesting ? <Loader size={12} className="animate-spin" /> : <Zap size={12} />}
                            Тест
                          </button>
                          <button
                            onClick={() => handleDeleteToken(existingToken.id, 'ProxyAPI OpenRouter')}
                            className="flex items-center gap-1 px-3 py-1 text-xs bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
                          >
                            <Trash2 size={12} />
                            Удалить
                          </button>
                        </div>
                      </div>
                      
                      {connectionStatus?.error_message && (
                        <div className="mt-2 flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
                          <AlertTriangle size={12} />
                          {connectionStatus.error_message}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Ввод нового токена */}
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={tokenInputs['proxyapi'] || ''}
                    onChange={(e) => setTokenInputs(prev => ({ ...prev, proxyapi: e.target.value }))}
                    placeholder={`${getExistingToken('proxyapi') ? 'Новый токен' : 'Введите токен'} (pk-...)`}
                    className="flex-1 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={() => handleSaveToken('proxyapi')}
                    disabled={!tokenInputs['proxyapi']?.trim() || saving === 'proxyapi'}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
                  >
                    {saving === 'proxyapi' ? (
                      <Loader size={14} className="animate-spin" />
                    ) : (
                      <Save size={14} />
                    )}
                    {getExistingToken('proxyapi') ? 'Обновить' : 'Сохранить'}
                  </button>
                </div>

                {/* Информация о доступных моделях - показываем только если есть активное соединение */}
                {hasActiveConnection() && (
                  <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-medium text-blue-900 dark:text-blue-100">
                        Доступные модели через ProxyAPI:
                      </h4>
                      {availableModels.length > 0 && (
                        <span className="text-xs text-blue-600 dark:text-blue-300">
                          {availableModels.length} моделей
                        </span>
                      )}
                    </div>
                    
                    {modelsLoading ? (
                      <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-300">
                        <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-500"></div>
                        Загрузка моделей...
                      </div>
                    ) : modelsError ? (
                      <div className="text-xs text-red-600 dark:text-red-400">
                        Ошибка: {modelsError}
                      </div>
                    ) : availableModels.length > 0 ? (
                      <div className="text-xs text-blue-800 dark:text-blue-200 space-y-1">
                        {availableModels.slice(0, 6).map((model) => (
                          <div key={model.id}>
                            • <code className="bg-blue-100 dark:bg-blue-900/30 px-1 rounded">{model.id}</code>
                            {model.description && ` - ${model.description.slice(0, 50)}${model.description.length > 50 ? '...' : ''}`}
                          </div>
                        ))}
                        {availableModels.length > 6 && (
                          <div className="text-blue-600 dark:text-blue-300 italic">
                            ... и еще {availableModels.length - 6} моделей
                          </div>
                        )}
                        <div className="text-blue-600 dark:text-blue-300 mt-2 pt-2 border-t border-blue-200 dark:border-blue-700">
                          💡 Модель выбирается в настройках модерации для каждого типа задач
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-blue-600 dark:text-blue-300">
                        Сохраните токен для загрузки доступных моделей
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Промпт - показываем только если есть активное соединение */}
          {hasActiveConnection() && (
            <div className="space-y-6">
              <div className="border-t border-neutral-200 dark:border-neutral-700 pt-6">
                <div className="mb-4">
                  <h3 className="text-lg font-medium text-neutral-900 dark:text-white">
                    Системный промпт модерации
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    Универсальная инструкция для всех AI моделей через ProxyAPI
                  </p>
                </div>

                {/* Список промптов */}
                {promptsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
                  </div>
                ) : promptsError ? (
                  <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl p-4">
                    <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                      <AlertTriangle size={16} />
                      <span>{promptsError}</span>
                    </div>
                    <button 
                      onClick={loadPrompts} 
                      className="mt-2 px-3 py-1 bg-red-500 hover:bg-red-600 text-white text-sm rounded-lg transition-colors"
                    >
                      Повторить попытку
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                  {(() => {
                    const proxyApiPrompt = prompts.find(prompt => prompt.provider === 'proxyapi');
                    
                    if (!proxyApiPrompt) {
                      return (
                        <div className="text-center py-12">
                          <div className="text-neutral-500 dark:text-neutral-400">
                            <AlertTriangle className="h-12 w-12 mx-auto mb-4" />
                            <p className="text-lg font-medium">Промпт не найден</p>
                            <p className="text-sm">Добавьте промпт для ProxyAPI</p>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="bg-neutral-50 dark:bg-neutral-800/50 rounded-xl p-6">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center text-white text-sm">
                              🚀
                            </div>
                            <div>
                              <h3 className="font-semibold text-neutral-900 dark:text-white">
                                Универсальный промпт модерации
                              </h3>
                              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                                Используется для всех AI моделей через ProxyAPI
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {editingId === proxyApiPrompt.id ? (
                              <>
                                <button
                                  onClick={() => handleSave(proxyApiPrompt.id)}
                                  className="p-2 text-green-600 hover:bg-green-50 rounded"
                                  title="Сохранить"
                                >
                                  <Save size={16} />
                                </button>
                                <button
                                  onClick={handleCancel}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded"
                                  title="Отмена"
                                >
                                  <X size={16} />
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => handleEdit(proxyApiPrompt)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded"
                                title="Редактировать"
                              >
                                <Edit2 size={16} />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mb-4">
                          <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                            Содержание промпта:
                          </label>
                          {editingId === proxyApiPrompt.id ? (
                            <textarea
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              rows={6}
                              className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          ) : (
                            <div className="bg-white dark:bg-neutral-800 rounded-lg p-4 border border-neutral-200 dark:border-neutral-700">
                              <pre className="text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap font-mono">
                                {proxyApiPrompt.content}
                              </pre>
                            </div>
                          )}
                        </div>

                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          Создан: {new Date(proxyApiPrompt.created_at).toLocaleString('ru-RU')}
                          {proxyApiPrompt.updated_at !== proxyApiPrompt.created_at && (
                            <span className="ml-4">
                              Обновлен: {new Date(proxyApiPrompt.updated_at).toLocaleString('ru-RU')}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}