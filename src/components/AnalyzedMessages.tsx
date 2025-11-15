import React, { useState, useEffect } from 'react';
import { moderationApi } from '../lib/moderationApi';
import { Eye, Trash2, AlertTriangle, Shield, MessageSquare } from 'lucide-react';

// Интерфейс для проанализированного сообщения
interface AnalyzedMessage {
  id: number;
  telegram_id: number;
  username?: string;
  message_text: string;
  is_spam: boolean;
  is_advertisement: boolean;
  contains_banned_words: boolean;
  detected_patterns: any;
  severity_score: number;
  recommended_action: string;
  ai_model_used?: string;
  ai_confidence?: number;
  tokens_used?: number;
  cost_usd?: number;
  analysis_timestamp: string;
}

interface AnalyzedMessagesData {
  data: AnalyzedMessage[];
  total: number;
  page: number;
  limit: number;
}

export const AnalyzedMessages: React.FC = () => {
  const [data, setData] = useState<AnalyzedMessagesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [days, setDays] = useState(7);
  const [selectedMessage, setSelectedMessage] = useState<AnalyzedMessage | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await moderationApi.getAnalyzedMessages(currentPage, 20, days);
      setData(result);
    } catch (err) {
      console.error('Error fetching analyzed messages:', err);
      setError('Ошибка загрузки данных');
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      setClearing(true);
      await moderationApi.clearAnalyzedMessages();
      setShowClearConfirm(false);
      await fetchData(); // Обновляем данные после очистки
    } catch (err) {
      console.error('Error clearing history:', err);
      setError('Ошибка очистки истории');
    } finally {
      setClearing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentPage, days]);

  const getSeverityColor = (score: number) => {
    if (score >= 6) return 'text-red-600 bg-red-50';
    if (score >= 4) return 'text-orange-600 bg-orange-50';
    if (score >= 2) return 'text-yellow-600 bg-yellow-50';
    return 'text-green-600 bg-green-50';
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'ban': return 'text-red-600 bg-red-50';
      case 'review': return 'text-orange-600 bg-orange-50';
      case 'mute': return 'text-yellow-600 bg-yellow-50';
      case 'warning': return 'text-blue-600 bg-blue-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-red-600 text-center">{error}</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">
              Проанализированные сообщения
            </h2>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">Период:</label>
              <select
                value={days}
                onChange={(e) => {
                  setDays(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value={1}>1 день</option>
                <option value={7}>7 дней</option>
                <option value={30}>30 дней</option>
                <option value={90}>90 дней</option>
              </select>
            </div>
            
            <button
              onClick={() => setShowClearConfirm(true)}
              disabled={!data?.data.length}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            >
              <Trash2 className="w-4 h-4" />
              Очистить историю
            </button>
          </div>
        </div>
      </div>

      <div className="p-6">
        {!data?.data.length ? (
          <div className="text-center py-8 text-gray-500">
            Нет проанализированных сообщений за выбранный период
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {data.data.map((message) => (
                <div
                  key={message.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                >
                  {/* Мобильная версия */}
                  <div className="block sm:hidden">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate">
                          @{message.username || 'unknown'}
                        </div>
                        <div className="text-xs text-gray-500">
                          ID: {message.telegram_id}
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedMessage(message)}
                        className="flex items-center gap-1 px-2 py-1 text-blue-600 hover:bg-blue-50 rounded-md text-xs ml-2"
                      >
                        <Eye className="w-3 h-3" />
                      </button>
                    </div>
                    
                    <div className="text-sm text-gray-800 mb-3 line-clamp-3">
                      {message.message_text}
                    </div>
                    
                    <div className="flex flex-wrap gap-1 mb-3">
                      {message.is_spam && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          <AlertTriangle className="w-3 h-3 mr-1" />
                          Спам
                        </span>
                      )}
                      {message.is_advertisement && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                          Реклама
                        </span>
                      )}
                      {message.contains_banned_words && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                          Запрещенные слова
                        </span>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center gap-1">
                        <span className={`px-2 py-1 rounded-full font-medium ${getSeverityColor(message.severity_score)}`}>
                          {message.severity_score}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className={`px-2 py-1 rounded-full font-medium ${getActionColor(message.recommended_action)}`}>
                          {message.recommended_action}
                        </span>
                      </div>
                      <div className="text-gray-500 col-span-2">
                        {new Date(message.analysis_timestamp).toLocaleString('ru-RU', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Десктопная версия */}
                  <div className="hidden sm:block">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-sm font-medium text-gray-900">
                            @{message.username || 'unknown'} (ID: {message.telegram_id})
                          </span>
                          <div className="flex gap-1">
                            {message.is_spam && (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                <AlertTriangle className="w-3 h-3 mr-1" />
                                Спам
                              </span>
                            )}
                            {message.is_advertisement && (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                                Реклама
                              </span>
                            )}
                            {message.contains_banned_words && (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                Запрещенные слова
                              </span>
                            )}
                          </div>
                        </div>
                        
                        <div className="text-sm text-gray-800 mb-2 line-clamp-2">
                          {message.message_text}
                        </div>
                        
                        <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap">
                          <span className={`px-2 py-1 rounded-full font-medium ${getSeverityColor(message.severity_score)}`}>
                            Серьезность: {message.severity_score}
                          </span>
                          <span className={`px-2 py-1 rounded-full font-medium ${getActionColor(message.recommended_action)}`}>
                            {message.recommended_action}
                          </span>
                          <span>
                            {new Date(message.analysis_timestamp).toLocaleString('ru-RU')}
                          </span>
                          {message.ai_model_used && (
                            <span className="text-blue-600">
                              Модель: {message.ai_model_used}
                            </span>
                          )}
                          {message.ai_confidence && (
                            <span className="text-green-600">
                              Уверенность: {(message.ai_confidence * 100).toFixed(1)}%
                            </span>
                          )}
                          {message.cost_usd && message.cost_usd > 0 && (
                            <span className="text-purple-600">
                              Стоимость: ${message.cost_usd.toFixed(4)}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <button
                        onClick={() => setSelectedMessage(message)}
                        className="flex items-center gap-1 px-3 py-1 text-blue-600 hover:bg-blue-50 rounded-md text-sm"
                      >
                        <Eye className="w-4 h-4" />
                        Подробнее
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Пагинация */}
            {data.total > 20 && (
              <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-200">
                <div className="text-sm text-gray-600">
                  Показано {((currentPage - 1) * 20) + 1}-{Math.min(currentPage * 20, data.total)} из {data.total}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Назад
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => prev + 1)}
                    disabled={currentPage * 20 >= data.total}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Далее
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Модальное окно с подробной информацией */}
      {selectedMessage && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-lg max-w-2xl w-full max-h-[95vh] sm:max-h-[90vh] overflow-y-auto">
            <div className="p-4 sm:p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">
                  Детали анализа сообщения
                </h3>
                <button
                  onClick={() => setSelectedMessage(null)}
                  className="text-gray-400 hover:text-gray-600 p-1"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            <div className="p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-1">Пользователь</div>
                  <span className="text-sm">@{selectedMessage.username || 'unknown'} (ID: {selectedMessage.telegram_id})</span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-1">Время анализа</div>
                  <span className="text-sm">{new Date(selectedMessage.analysis_timestamp).toLocaleString('ru-RU')}</span>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-700 mb-2">Текст сообщения</div>
                <div className="bg-gray-50 p-3 rounded-md text-sm">
                  {selectedMessage.message_text}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-1">Оценка серьезности</div>
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-sm font-medium ${getSeverityColor(selectedMessage.severity_score)}`}>
                    {selectedMessage.severity_score}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-1">Рекомендуемое действие</div>
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-sm font-medium ${getActionColor(selectedMessage.recommended_action)}`}>
                    {selectedMessage.recommended_action}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-1">Спам</div>
                  <span className={`text-sm ${selectedMessage.is_spam ? 'text-red-600' : 'text-green-600'}`}>
                    {selectedMessage.is_spam ? 'Да' : 'Нет'}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-1">Реклама</div>
                  <span className={`text-sm ${selectedMessage.is_advertisement ? 'text-red-600' : 'text-green-600'}`}>
                    {selectedMessage.is_advertisement ? 'Да' : 'Нет'}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-1">Запрещенные слова</div>
                  <span className={`text-sm ${selectedMessage.contains_banned_words ? 'text-red-600' : 'text-green-600'}`}>
                    {selectedMessage.contains_banned_words ? 'Да' : 'Нет'}
                  </span>
                </div>
              </div>

              {selectedMessage.ai_model_used && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm font-medium text-gray-700 mb-1">Модель ИИ</div>
                    <span className="text-sm">{selectedMessage.ai_model_used}</span>
                  </div>
                  {selectedMessage.ai_confidence && (
                    <div>
                      <div className="text-sm font-medium text-gray-700 mb-1">Уверенность ИИ</div>
                      <span className="text-sm">{(selectedMessage.ai_confidence * 100).toFixed(1)}%</span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {selectedMessage.tokens_used && (
                  <div>
                    <div className="text-sm font-medium text-gray-700 mb-1">Использовано токенов</div>
                    <span className="text-sm">{selectedMessage.tokens_used}</span>
                  </div>
                )}
                {selectedMessage.cost_usd && selectedMessage.cost_usd > 0 && (
                  <div>
                    <div className="text-sm font-medium text-gray-700 mb-1">Стоимость анализа</div>
                    <span className="text-sm text-purple-600">${selectedMessage.cost_usd.toFixed(4)}</span>
                  </div>
                )}
              </div>

              {selectedMessage.detected_patterns && (
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-2">Обнаруженные паттерны</div>
                  <div className="space-y-1">
                    {Array.isArray(selectedMessage.detected_patterns) ? 
                      selectedMessage.detected_patterns.map((pattern, index) => (
                        <span
                          key={index}
                          className="inline-block bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full mr-2 mb-1"
                        >
                          {pattern}
                        </span>
                      )) :
                      <span className="text-sm text-gray-600">
                        {JSON.stringify(selectedMessage.detected_patterns)}
                      </span>
                    }
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно подтверждения очистки */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Подтвердите очистку
                  </h3>
                  <p className="text-sm text-gray-600">
                    Это действие нельзя отменить. Вся история проанализированных сообщений будет удалена.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowClearConfirm(false)}
                  disabled={clearing}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:opacity-50"
                >
                  Отмена
                </button>
                <button
                  onClick={handleClearHistory}
                  disabled={clearing}
                  className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
                >
                  {clearing && (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  )}
                  Очистить
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};