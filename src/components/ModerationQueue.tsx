import React, { useState, useEffect } from 'react';
import {
  Clock,
  Search,
  Filter,
  Eye,
  CheckCircle,
  XCircle,
  AlertTriangle,
  User,
  MessageSquare,
  Shield,
  Calendar,
  X,
  Loader,
  Check,
  Ban
} from 'lucide-react';
import { moderationApi } from '../lib/moderationApi';
import { ResponsiveTable } from './ResponsiveTable';
import type { ModerationQueue } from '../types/telegram';

interface ModerationQueueProps {
  onStatsUpdate?: () => void;
}

const PRIORITY_COLORS = {
  1: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-950/30 dark:text-yellow-400',
  2: 'text-orange-600 bg-orange-100 dark:bg-orange-950/30 dark:text-orange-400',
  3: 'text-red-600 bg-red-100 dark:bg-red-950/30 dark:text-red-400'
} as const;

const STATUS_COLORS = {
  pending: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-950/30 dark:text-yellow-400',
  approved: 'text-green-600 bg-green-100 dark:bg-green-950/30 dark:text-green-400',
  rejected: 'text-red-600 bg-red-100 dark:bg-red-950/30 dark:text-red-400',
  auto_handled: 'text-blue-600 bg-blue-100 dark:bg-blue-950/30 dark:text-blue-400'
} as const;

const STATUS_LABELS = {
  pending: 'Ожидает',
  approved: 'Одобрено',
  rejected: 'Отклонено',
  auto_handled: 'Авто-обработано'
} as const;

export function ModerationQueue({ onStatsUpdate }: ModerationQueueProps) {
  const [queue, setQueue] = useState<ModerationQueue[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('pending');
  const [selectedItem, setSelectedItem] = useState<ModerationQueue | null>(null);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    loadQueue();
  }, [currentPage, filterStatus]);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const data = await moderationApi.getQueue(currentPage, itemsPerPage, filterStatus);
      setQueue(data.data);
      setTotalPages(Math.ceil(data.total / itemsPerPage));
    } catch (error) {
      console.error('Failed to load moderation queue:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (id: number, action: 'approved' | 'rejected') => {
    setReviewingId(id);
    try {
      await moderationApi.reviewMessage(id, action, reviewComment || undefined);
      setReviewComment('');
      loadQueue();
      onStatsUpdate?.();
    } catch (error) {
      console.error('Failed to review message:', error);
    } finally {
      setReviewingId(null);
    }
  };

  const filteredQueue = queue.filter(item => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    return (
      item.telegram_id.toString().includes(searchLower) ||
      item.username?.toLowerCase().includes(searchLower) ||
      item.message_text.toLowerCase().includes(searchLower) ||
      item.detected_issues.some(issue => issue.toLowerCase().includes(searchLower))
    );
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const truncateText = (text: string, maxLength: number = 100) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  const getPriorityLabel = (priority: 1 | 2 | 3) => {
    switch (priority) {
      case 1: return 'Низкий';
      case 2: return 'Средний';
      case 3: return 'Высокий';
      default: return 'Неизвестно';
    }
  };

  return (
    <div className="space-y-6">
      {/* Заголовок и фильтры */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Clock className="h-6 w-6 text-blue-600" />
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Очередь модерации
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Сообщения, требующие ручной проверки
              </p>
            </div>
          </div>
        </div>

        {/* Поиск и фильтры */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Поиск по пользователю, тексту, проблемам..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="pending">Ожидающие</option>
              <option value="approved">Одобренные</option>
              <option value="rejected">Отклоненные</option>
              <option value="auto_handled">Авто-обработанные</option>
            </select>
          </div>
        </div>

        {/* Таблица очереди */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <>
            {/* Мобильная версия - карточки */}
            <div className="block lg:hidden space-y-4">
              {filteredQueue.map((item) => (
                <div key={item.id} className="bg-neutral-50 dark:bg-neutral-800/50 rounded-xl p-4 border border-neutral-200 dark:border-neutral-700">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <User className="h-4 w-4 text-neutral-400" />
                        <span className="text-sm font-medium text-neutral-900 dark:text-white truncate">
                          {item.username || `ID: ${item.telegram_id}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <Calendar className="h-3 w-3" />
                        {formatDate(item.created_at)}
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedItem(item)}
                      className="p-2 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                    >
                      <Eye size={16} />
                    </button>
                  </div>
                  
                  <div className="text-sm text-neutral-600 dark:text-neutral-400 mb-3 line-clamp-2">
                    {item.message_text}
                  </div>
                  
                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${PRIORITY_COLORS[item.priority]}`}>
                      {getPriorityLabel(item.priority)}
                    </span>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[item.status]}`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                  </div>
                  
                  <div className="flex flex-wrap gap-1 mb-3">
                    {item.detected_issues.slice(0, 3).map((issue, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-red-100 dark:bg-red-950/30 text-red-800 dark:text-red-400"
                      >
                        {issue}
                      </span>
                    ))}
                    {item.detected_issues.length > 3 && (
                      <span className="text-xs text-neutral-500 dark:text-neutral-400">
                        +{item.detected_issues.length - 3}
                      </span>
                    )}
                  </div>
                  
                  {item.status === 'pending' && (
                    <div className="flex gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-700">
                      <button
                        onClick={() => handleReview(item.id, 'approved')}
                        disabled={reviewingId === item.id}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white text-sm font-medium transition-colors"
                      >
                        {reviewingId === item.id ? (
                          <Loader size={14} className="animate-spin" />
                        ) : (
                          <CheckCircle size={14} />
                        )}
                        Одобрить
                      </button>
                      <button
                        onClick={() => handleReview(item.id, 'rejected')}
                        disabled={reviewingId === item.id}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white text-sm font-medium transition-colors"
                      >
                        {reviewingId === item.id ? (
                          <Loader size={14} className="animate-spin" />
                        ) : (
                          <XCircle size={14} />
                        )}
                        Отклонить
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Десктопная версия - таблица */}
            <div className="hidden lg:block">
              <ResponsiveTable minWidth="1000px">
                <thead className="bg-neutral-50 dark:bg-neutral-800/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Дата
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Пользователь
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Сообщение
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Проблемы
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Приоритет
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Статус
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {filteredQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-neutral-600 dark:text-neutral-400">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        {formatDate(item.created_at)}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-neutral-400" />
                        <div>
                          <div className="text-sm font-medium text-neutral-900 dark:text-white">
                            {item.username || `ID: ${item.telegram_id}`}
                          </div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400">
                            {item.telegram_id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 max-w-xs">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-neutral-400 flex-shrink-0" />
                        <span className="text-sm text-neutral-600 dark:text-neutral-400 truncate">
                          {truncateText(item.message_text)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-1">
                        {item.detected_issues.slice(0, 2).map((issue, index) => (
                          <span
                            key={index}
                            className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-red-100 dark:bg-red-950/30 text-red-800 dark:text-red-400"
                          >
                            {issue}
                          </span>
                        ))}
                        {item.detected_issues.length > 2 && (
                          <span className="text-xs text-neutral-500 dark:text-neutral-400">
                            +{item.detected_issues.length - 2}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${PRIORITY_COLORS[item.priority]}`}>
                        {getPriorityLabel(item.priority)}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[item.status]}`}>
                        {STATUS_LABELS[item.status]}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedItem(item)}
                          className="p-2 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                          title="Подробности"
                        >
                          <Eye size={16} />
                        </button>
                        {item.status === 'pending' && (
                          <>
                            <button
                              onClick={() => handleReview(item.id, 'approved')}
                              disabled={reviewingId === item.id}
                              className="p-2 rounded-lg text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/30 transition-colors disabled:opacity-50"
                              title="Одобрить"
                            >
                              {reviewingId === item.id ? (
                                <Loader size={16} className="animate-spin" />
                              ) : (
                                <CheckCircle size={16} />
                              )}
                            </button>
                            <button
                              onClick={() => handleReview(item.id, 'rejected')}
                              disabled={reviewingId === item.id}
                              className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50"
                              title="Отклонить"
                            >
                              {reviewingId === item.id ? (
                                <Loader size={16} className="animate-spin" />
                              ) : (
                                <XCircle size={16} />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              </ResponsiveTable>
            </div>

            {/* Пагинация */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-6">
                <div className="text-sm text-neutral-600 dark:text-neutral-400">
                  Страница {currentPage} из {totalPages}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Назад
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Вперед
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {filteredQueue.length === 0 && !loading && (
          <div className="text-center py-8">
            <Clock className="mx-auto h-12 w-12 text-neutral-400 mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">
              {searchTerm || filterStatus !== 'pending' 
                ? 'Сообщения не найдены' 
                : 'Очередь модерации пуста'
              }
            </p>
          </div>
        )}
      </div>

      {/* Модальное окно с подробностями */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-2xl max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Подробности сообщения
              </h3>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-2 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6">
              {/* Основная информация */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Дата создания
                    </label>
                    <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                      <Calendar className="h-4 w-4" />
                      {formatDate(selectedItem.created_at)}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Пользователь
                    </label>
                    <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                      <User className="h-4 w-4" />
                      {selectedItem.username || `ID: ${selectedItem.telegram_id}`}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Приоритет
                    </label>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${PRIORITY_COLORS[selectedItem.priority]}`}>
                      {getPriorityLabel(selectedItem.priority)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Статус
                    </label>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[selectedItem.status]}`}>
                      {STATUS_LABELS[selectedItem.status]}
                    </span>
                  </div>

                  {selectedItem.reviewed_at && (
                    <div>
                      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                        Дата проверки
                      </label>
                      <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                        <Calendar className="h-4 w-4" />
                        {formatDate(selectedItem.reviewed_at)}
                      </div>
                    </div>
                  )}

                  {selectedItem.chat_id && (
                    <div>
                      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                        ID чата
                      </label>
                      <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                        <MessageSquare className="h-4 w-4" />
                        {selectedItem.chat_id}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Текст сообщения */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Текст сообщения
                </label>
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                  <p className="text-sm text-neutral-900 dark:text-white whitespace-pre-wrap">
                    {selectedItem.message_text}
                  </p>
                </div>
              </div>

              {/* Обнаруженные проблемы */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Обнаруженные проблемы
                </label>
                <div className="flex flex-wrap gap-2">
                  {selectedItem.detected_issues.map((issue, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-medium bg-red-100 dark:bg-red-950/30 text-red-800 dark:text-red-400"
                    >
                      <AlertTriangle className="h-4 w-4 mr-1" />
                      {issue}
                    </span>
                  ))}
                </div>
              </div>

              {/* Комментарий админа */}
              {selectedItem.admin_comment && (
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Комментарий администратора
                  </label>
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                    <p className="text-sm text-neutral-900 dark:text-white">
                      {selectedItem.admin_comment}
                    </p>
                  </div>
                </div>
              )}

              {/* Действия для ожидающих сообщений */}
              {selectedItem.status === 'pending' && (
                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Комментарий (необязательно)
                  </label>
                  <textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Добавьте комментарий к решению..."
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                  
                  <div className="flex items-center gap-3 mt-4">
                    <button
                      onClick={() => handleReview(selectedItem.id, 'approved')}
                      disabled={reviewingId === selectedItem.id}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-green-500 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
                    >
                      {reviewingId === selectedItem.id ? (
                        <Loader size={16} className="animate-spin" />
                      ) : (
                        <Check size={16} />
                      )}
                      Одобрить
                    </button>
                    <button
                      onClick={() => handleReview(selectedItem.id, 'rejected')}
                      disabled={reviewingId === selectedItem.id}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
                    >
                      {reviewingId === selectedItem.id ? (
                        <Loader size={16} className="animate-spin" />
                      ) : (
                        <Ban size={16} />
                      )}
                      Отклонить
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}