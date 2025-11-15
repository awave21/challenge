import React, { useState, useEffect } from 'react';
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Eye,
  Settings,
  ExternalLink,
  Zap,
  Activity
} from 'lucide-react';
import { moderationApi } from '../lib/moderationApi';

interface SpamCheckResult {
  is_spam: boolean;
  is_advertisement: boolean;
  contains_banned_words: boolean;
  detected_patterns: string[];
  severity_score: number;
  recommended_action: string;
  providers_used: string[];
  detailed_results?: Array<{
    provider: string;
    is_spam: boolean;
    confidence?: string;
  }>;
}

export function ModerationControl() {
  const [testMessage, setTestMessage] = useState('');
  const [checkResult, setCheckResult] = useState<SpamCheckResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const data = await moderationApi.getStats();
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const testSpamDetection = async () => {
    if (!testMessage.trim()) return;

    setLoading(true);
    try {
      const result = await moderationApi.checkMessage(testMessage, 123456789);
      setCheckResult(result);
    } catch (error) {
      console.error('Spam check failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'ban': return 'text-red-600 bg-red-100 dark:bg-red-950/30 dark:text-red-400';
      case 'review': return 'text-orange-600 bg-orange-100 dark:bg-orange-950/30 dark:text-orange-400';
      case 'mute': return 'text-yellow-600 bg-yellow-100 dark:bg-yellow-950/30 dark:text-yellow-400';
      case 'warning': return 'text-blue-600 bg-blue-100 dark:bg-blue-950/30 dark:text-blue-400';
      default: return 'text-neutral-600 bg-neutral-100 dark:bg-neutral-800 dark:text-neutral-400';
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case 'ban': return 'Бан';
      case 'review': return 'На проверку';
      case 'mute': return 'Мут';
      case 'warning': return 'Предупреждение';
      default: return 'Без действий';
    }
  };

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-3 mb-4">
          <Shield className="h-6 w-6 text-blue-600" />
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
              Контроль модерации
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Тестирование и управление системой детекции спама
            </p>
          </div>
        </div>

        {/* Статистика */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-neutral-50 dark:bg-neutral-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="h-4 w-4 text-red-500" />
                <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Сегодня
                </span>
              </div>
              <div className="text-2xl font-bold text-neutral-900 dark:text-white">
                {stats.violations_today}
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-neutral-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-1">
                <Activity className="h-4 w-4 text-orange-500" />
                <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  За неделю
                </span>
              </div>
              <div className="text-2xl font-bold text-neutral-900 dark:text-white">
                {stats.violations_week}
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-neutral-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-1">
                <Eye className="h-4 w-4 text-blue-500" />
                <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  На проверке
                </span>
              </div>
              <div className="text-2xl font-bold text-neutral-900 dark:text-white">
                {stats.pending_reviews}
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-neutral-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-1">
                <Settings className="h-4 w-4 text-green-500" />
                <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Паттерны
                </span>
              </div>
              <div className="text-2xl font-bold text-neutral-900 dark:text-white">
                {stats.active_patterns}
              </div>
            </div>
          </div>
        )}

        {/* Тестирование сообщений */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Тестировать сообщение
            </label>
            <div className="flex gap-3">
              <textarea
                value={testMessage}
                onChange={(e) => setTestMessage(e.target.value)}
                placeholder="Введите текст для проверки на спам..."
                className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                rows={3}
              />
              <button
                onClick={testSpamDetection}
                disabled={loading || !testMessage.trim()}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 dark:disabled:bg-neutral-700 text-white rounded-xl font-medium transition-colors flex items-center gap-2"
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                Проверить
              </button>
            </div>
          </div>

          {/* Результат проверки */}
          {checkResult && (
            <div className="bg-neutral-50 dark:bg-neutral-800 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-neutral-900 dark:text-white">
                  Результат проверки
                </h3>
                <div className="flex items-center gap-2">
                  {checkResult.providers_used.map((provider) => (
                    <span
                      key={provider}
                      className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-100 dark:bg-blue-950/30 text-blue-800 dark:text-blue-400"
                    >
                      {provider === 'local' ? 'Локально' : provider}
                      {provider !== 'local' && <ExternalLink className="ml-1 h-3 w-3" />}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="flex items-center gap-2">
                  {checkResult.is_spam ? (
                    <XCircle className="h-5 w-5 text-red-500" />
                  ) : (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  )}
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">
                    {checkResult.is_spam ? 'Спам' : 'Не спам'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {checkResult.is_advertisement ? (
                    <XCircle className="h-5 w-5 text-orange-500" />
                  ) : (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  )}
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">
                    {checkResult.is_advertisement ? 'Реклама' : 'Не реклама'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Серьезность: {checkResult.severity_score}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getActionColor(checkResult.recommended_action)}`}>
                    {getActionLabel(checkResult.recommended_action)}
                  </span>
                </div>
              </div>

              {checkResult.detected_patterns.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Обнаруженные паттерны:
                  </h4>
                  <div className="space-y-1">
                    {checkResult.detected_patterns.map((pattern, index) => (
                      <div
                        key={index}
                        className="text-sm text-neutral-600 dark:text-neutral-400 bg-white dark:bg-neutral-900 px-3 py-2 rounded-lg"
                      >
                        {pattern}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {checkResult.detailed_results && (
                <div>
                  <h4 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Детальные результаты:
                  </h4>
                  <div className="space-y-2">
                    {checkResult.detailed_results.map((result, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between text-sm bg-white dark:bg-neutral-900 px-3 py-2 rounded-lg"
                      >
                        <span className="font-medium">
                          {result.provider === 'local' ? 'Локальная проверка' : result.provider}
                        </span>
                        <div className="flex items-center gap-2">
                          {result.confidence && (
                            <span className="text-xs text-neutral-500">
                              ({result.confidence})
                            </span>
                          )}
                          {result.is_spam ? (
                            <XCircle className="h-4 w-4 text-red-500" />
                          ) : (
                            <CheckCircle className="h-4 w-4 text-green-500" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Быстрые действия */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">
          Быстрые действия
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button className="flex items-center gap-3 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
            <Settings className="h-5 w-5 text-blue-600" />
            <div className="text-left">
              <div className="font-medium text-neutral-900 dark:text-white">
                Настройки API
              </div>
              <div className="text-sm text-neutral-600 dark:text-neutral-400">
                Конфигурация внешних сервисов
              </div>
            </div>
          </button>

          <button className="flex items-center gap-3 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
            <Eye className="h-5 w-5 text-orange-600" />
            <div className="text-left">
              <div className="font-medium text-neutral-900 dark:text-white">
                Очередь модерации
              </div>
              <div className="text-sm text-neutral-600 dark:text-neutral-400">
                Сообщения на проверке
              </div>
            </div>
          </button>

          <button className="flex items-center gap-3 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <div className="text-left">
              <div className="font-medium text-neutral-900 dark:text-white">
                История нарушений
              </div>
              <div className="text-sm text-neutral-600 dark:text-neutral-400">
                Все зафиксированные случаи
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}