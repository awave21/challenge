import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Search,
  Filter,
  Calendar,
  User,
  MessageSquare,
  Shield,
  Clock,
  ExternalLink,
  Eye,
  X
} from 'lucide-react';
import { moderationApi } from '../lib/moderationApi';
import { ResponsiveTable } from './ResponsiveTable';
import type { ModerationViolation } from '../types/telegram';

interface ViolationsHistoryProps {
  onStatsUpdate?: () => void;
}

const VIOLATION_TYPES = {
  spam: { label: 'Спам', color: 'text-red-600 bg-red-100 dark:bg-red-950/30 dark:text-red-400' },
  advertisement: { label: 'Реклама', color: 'text-orange-600 bg-orange-100 dark:bg-orange-950/30 dark:text-orange-400' },
  banned_word: { label: 'Запрещенные слова', color: 'text-purple-600 bg-purple-100 dark:bg-purple-950/30 dark:text-purple-400' },
  flood: { label: 'Флуд', color: 'text-blue-600 bg-blue-100 dark:bg-blue-950/30 dark:text-blue-400' },
  other: { label: 'Другое', color: 'text-neutral-600 bg-neutral-100 dark:bg-neutral-800 dark:text-neutral-400' }
} as const;

const ACTION_TYPES = {
  warning: { label: 'Предупреждение', color: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-950/30 dark:text-yellow-400' },
  mute: { label: 'Мут', color: 'text-orange-600 bg-orange-100 dark:bg-orange-950/30 dark:text-orange-400' },
  kick: { label: 'Исключение', color: 'text-orange-600 bg-orange-100 dark:bg-orange-950/30 dark:text-orange-400' },
  ban: { label: 'Бан', color: 'text-red-600 bg-red-100 dark:bg-red-950/30 dark:text-red-400' },
  none: { label: 'Без действий', color: 'text-neutral-600 bg-neutral-100 dark:bg-neutral-800 dark:text-neutral-400' }
} as const;

export function ViolationsHistory({ onStatsUpdate }: ViolationsHistoryProps) {
  const [violations, setViolations] = useState<ModerationViolation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterAction, setFilterAction] = useState<string>('all');
  const [dateRange, setDateRange] = useState<string>('all');
  const [selectedViolation, setSelectedViolation] = useState<ModerationViolation | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    loadViolations();
  }, [currentPage, filterType, filterAction, dateRange]);

  const loadViolations = async () => {
    setLoading(true);
    try {
      const params: any = {
        page: currentPage,
        limit: itemsPerPage
      };

      if (filterType !== 'all') params.violation_type = filterType;
      if (filterAction !== 'all') params.action_taken = filterAction;
      if (dateRange !== 'all') {
        params.days = parseInt(dateRange);
      }

      const data = await moderationApi.getViolations(params);
      setViolations(data.data);
      setTotalPages(Math.ceil(data.total / itemsPerPage));
    } catch (error) {
      console.error('Failed to load violations:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredViolations = violations.filter(violation => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    return (
      violation.telegram_id.toString().includes(searchLower) ||
      violation.username?.toLowerCase().includes(searchLower) ||
      violation.message_text?.toLowerCase().includes(searchLower)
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

  return (
    <div className="space-y-6">
      {/* Заголовок и фильтры */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-6 w-6 text-red-600" />
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
                История нарушений
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Все зафиксированные нарушения и принятые меры
              </p>
            </div>
          </div>
        </div>

        {/* Поиск и фильтры */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Поиск по пользователю, тексту..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="all">Все типы</option>
            {Object.entries(VIOLATION_TYPES).map(([key, { label }]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>

          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="px-3 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="all">Все действия</option>
            {Object.entries(ACTION_TYPES).map(([key, { label }]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>

          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-3 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="all">Все время</option>
            <option value="1">Последний день</option>
            <option value="7">Последняя неделя</option>
            <option value="30">Последний месяц</option>
            <option value="90">Последние 3 месяца</option>
          </select>
        </div>

        {/* Таблица нарушений */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-red-500"></div>
          </div>
        ) : (
          <>
            {/* Мобильная версия - карточки */}
            <div className="block lg:hidden space-y-4">
              {filteredViolations.map((violation) => (
                <div key={violation.id} className="bg-neutral-50 dark:bg-neutral-800/50 rounded-xl p-4 border border-neutral-200 dark:border-neutral-700">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <User className="h-4 w-4 text-neutral-400" />
                        <span className="text-sm font-medium text-neutral-900 dark:text-white truncate">
                          {violation.username || `ID: ${violation.telegram_id}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <Clock className="h-3 w-3" />
                        {formatDate(violation.created_at)}
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedViolation(violation)}
                      className="p-2 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                    >
                      <Eye size={16} />
                    </button>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      VIOLATION_TYPES[violation.violation_type as keyof typeof VIOLATION_TYPES]?.color ||
                      VIOLATION_TYPES.other.color
                    }`}>
                      {VIOLATION_TYPES[violation.violation_type as keyof typeof VIOLATION_TYPES]?.label || 'Другое'}
                    </span>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      ACTION_TYPES[violation.action_taken as keyof typeof ACTION_TYPES]?.color ||
                      ACTION_TYPES.none.color
                    }`}>
                      {ACTION_TYPES[violation.action_taken as keyof typeof ACTION_TYPES]?.label || 'Без действий'}
                    </span>
                    <div className="flex items-center gap-1">
                      <Shield className="h-3 w-3 text-neutral-400" />
                      <span className="text-xs text-neutral-600 dark:text-neutral-400">
                        {violation.severity}/3
                      </span>
                    </div>
                  </div>
                  
                  {violation.message_text && (
                    <div className="flex items-start gap-2">
                      <MessageSquare className="h-4 w-4 text-neutral-400 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2">
                        {violation.message_text}
                      </span>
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
                    Тип
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Сообщение
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Действие
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Серьезность
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                    Подробности
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {filteredViolations.map((violation) => (
                  <tr key={violation.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-neutral-600 dark:text-neutral-400">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        {formatDate(violation.created_at)}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-neutral-400" />
                        <div>
                          <div className="text-sm font-medium text-neutral-900 dark:text-white">
                            {violation.username || `ID: ${violation.telegram_id}`}
                          </div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400">
                            {violation.telegram_id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        VIOLATION_TYPES[violation.violation_type as keyof typeof VIOLATION_TYPES]?.color || 
                        VIOLATION_TYPES.other.color
                      }`}>
                        {VIOLATION_TYPES[violation.violation_type as keyof typeof VIOLATION_TYPES]?.label || 'Другое'}
                      </span>
                    </td>
                    <td className="px-4 py-4 max-w-xs">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-neutral-400 flex-shrink-0" />
                        <span className="text-sm text-neutral-600 dark:text-neutral-400 truncate">
                          {violation.message_text ? truncateText(violation.message_text) : 'Нет текста'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        ACTION_TYPES[violation.action_taken as keyof typeof ACTION_TYPES]?.color || 
                        ACTION_TYPES.none.color
                      }`}>
                        {ACTION_TYPES[violation.action_taken as keyof typeof ACTION_TYPES]?.label || 'Без действий'}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Shield className="h-4 w-4 text-neutral-400" />
                        <span className="text-sm text-neutral-600 dark:text-neutral-400">
                          {violation.severity}/3
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        onClick={() => setSelectedViolation(violation)}
                        className="p-2 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                        title="Подробности"
                      >
                        <Eye size={16} />
                      </button>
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

        {filteredViolations.length === 0 && !loading && (
          <div className="text-center py-8">
            <AlertTriangle className="mx-auto h-12 w-12 text-neutral-400 mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">
              {searchTerm || filterType !== 'all' || filterAction !== 'all' || dateRange !== 'all' 
                ? 'Нарушения не найдены' 
                : 'Нет зафиксированных нарушений'
              }
            </p>
          </div>
        )}
      </div>

      {/* Модальное окно с подробностями нарушения */}
      {selectedViolation && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-2xl max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Подробности нарушения
              </h3>
              <button
                onClick={() => setSelectedViolation(null)}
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
                      Дата и время
                    </label>
                    <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                      <Clock className="h-4 w-4" />
                      {formatDate(selectedViolation.created_at)}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Пользователь
                    </label>
                    <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                      <User className="h-4 w-4" />
                      {selectedViolation.username || `ID: ${selectedViolation.telegram_id}`}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Тип нарушения
                    </label>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      VIOLATION_TYPES[selectedViolation.violation_type as keyof typeof VIOLATION_TYPES]?.color || 
                      VIOLATION_TYPES.other.color
                    }`}>
                      {VIOLATION_TYPES[selectedViolation.violation_type as keyof typeof VIOLATION_TYPES]?.label || 'Другое'}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Принятое действие
                    </label>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      ACTION_TYPES[selectedViolation.action_taken as keyof typeof ACTION_TYPES]?.color || 
                      ACTION_TYPES.none.color
                    }`}>
                      {ACTION_TYPES[selectedViolation.action_taken as keyof typeof ACTION_TYPES]?.label || 'Без действий'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Серьезность
                    </label>
                    <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                      <Shield className="h-4 w-4" />
                      {selectedViolation.severity}/3
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Обнаруженные паттерны
                    </label>
                    <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                      <MessageSquare className="h-4 w-4" />
                      {selectedViolation.detected_patterns.join(', ') || 'Нет'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Текст сообщения */}
              {selectedViolation.message_text && (
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Текст сообщения
                  </label>
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                    <p className="text-sm text-neutral-900 dark:text-white whitespace-pre-wrap">
                      {selectedViolation.message_text}
                    </p>
                  </div>
                </div>
              )}

              {/* Дополнительная информация */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Уведомлен админ
                  </label>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    selectedViolation.admin_notified
                      ? 'bg-green-100 dark:bg-green-950/30 text-green-800 dark:text-green-400'
                      : 'bg-red-100 dark:bg-red-950/30 text-red-800 dark:text-red-400'
                  }`}>
                    {selectedViolation.admin_notified ? 'Да' : 'Нет'}
                  </span>
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Автоматическое действие
                  </label>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    selectedViolation.auto_action
                      ? 'bg-blue-100 dark:bg-blue-950/30 text-blue-800 dark:text-blue-400'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-400'
                  }`}>
                    {selectedViolation.auto_action ? 'Да' : 'Нет'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}