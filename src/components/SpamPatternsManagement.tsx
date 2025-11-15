import React, { useState, useEffect } from 'react';
import {
  Shield,
  Plus,
  Search,
  Edit3,
  Trash2,
  Power,
  PowerOff,
  AlertTriangle,
  Link,
  Hash,
  Phone,
  Mail,
  Code,
  X,
  Loader,
  Save
} from 'lucide-react';
import { moderationApi } from '../lib/moderationApi';
import { ResponsiveTable } from './ResponsiveTable';
import type { SpamPattern } from '../types/telegram';

interface SpamPatternsManagementProps {
  onStatsUpdate?: () => void;
}

const PATTERN_TYPES = {
  url: { icon: Link, label: 'URL', color: 'blue' },
  keyword: { icon: Hash, label: 'Ключевое слово', color: 'purple' },
  regex: { icon: Code, label: 'Регулярное выражение', color: 'orange' },
  phone: { icon: Phone, label: 'Телефон', color: 'green' },
  email: { icon: Mail, label: 'Email', color: 'red' }
} as const;

const SEVERITY_COLORS = {
  1: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-950/30 dark:text-yellow-400',
  2: 'text-orange-600 bg-orange-100 dark:bg-orange-950/30 dark:text-orange-400',
  3: 'text-red-600 bg-red-100 dark:bg-red-950/30 dark:text-red-400'
} as const;

export function SpamPatternsManagement({ onStatsUpdate }: SpamPatternsManagementProps) {
  const [patterns, setPatterns] = useState<SpamPattern[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPattern, setEditingPattern] = useState<SpamPattern | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newPattern, setNewPattern] = useState({
    pattern_type: 'keyword' as keyof typeof PATTERN_TYPES,
    pattern_value: '',
    description: '',
    severity: 1 as const
  });

  useEffect(() => {
    loadPatterns();
  }, []);

  const loadPatterns = async () => {
    setLoading(true);
    try {
      const data = await moderationApi.getPatterns();
      setPatterns(data);
    } catch (error) {
      console.error('Failed to load patterns:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddPattern = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPattern.pattern_value.trim()) return;

    setIsSubmitting(true);
    try {
      await moderationApi.addPattern(newPattern);
      setNewPattern({
        pattern_type: 'keyword' as keyof typeof PATTERN_TYPES,
        pattern_value: '',
        description: '',
        severity: 1
      });
      setShowAddModal(false);
      loadPatterns();
      onStatsUpdate?.();
    } catch (error) {
      console.error('Failed to add pattern:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePattern = async (id: number, updates: Partial<SpamPattern>) => {
    try {
      await moderationApi.updatePattern(id, updates);
      loadPatterns();
      onStatsUpdate?.();
    } catch (error) {
      console.error('Failed to update pattern:', error);
    }
  };

  const handleDeletePattern = async (id: number) => {
    if (window.confirm('Удалить этот паттерн?')) {
      try {
        await moderationApi.deletePattern(id);
        loadPatterns();
        onStatsUpdate?.();
      } catch (error) {
        console.error('Failed to delete pattern:', error);
      }
    }
  };

  const handleTogglePattern = async (id: number, isActive: boolean) => {
    await handleUpdatePattern(id, { is_active: !isActive });
  };

  const filteredPatterns = patterns.filter(pattern => {
    const matchesSearch = pattern.pattern_value.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         pattern.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || pattern.pattern_type === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      {/* Заголовок и управление */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-orange-600" />
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Паттерны детекции спама
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Правила для автоматического обнаружения спама и рекламы
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-medium transition-colors w-full sm:w-auto min-h-touch"
          >
            <Plus size={18} />
            <span className="sm:inline">Добавить паттерн</span>
          </button>
        </div>

        {/* Поиск и фильтры */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Поиск паттернов..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="all">Все типы</option>
              {Object.entries(PATTERN_TYPES).map(([key, { label }]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Таблица паттернов */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange-500"></div>
          </div>
        ) : (
          <ResponsiveTable minWidth="800px">
            <thead className="bg-neutral-50 dark:bg-neutral-800/50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Тип
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Паттерн
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Описание
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Серьезность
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
              {filteredPatterns.map((pattern) => {
                const PatternIcon = PATTERN_TYPES[pattern.pattern_type].icon;
                return (
                  <tr key={pattern.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <PatternIcon className="h-4 w-4 text-neutral-600 dark:text-neutral-400" />
                        <span className="text-sm font-medium text-neutral-900 dark:text-white">
                          {PATTERN_TYPES[pattern.pattern_type].label}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <code className="text-sm bg-neutral-100 dark:bg-neutral-800 px-2 py-1 rounded font-mono">
                        {pattern.pattern_value.length > 50 
                          ? pattern.pattern_value.substring(0, 50) + '...'
                          : pattern.pattern_value
                        }
                      </code>
                    </td>
                    <td className="px-4 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                      {pattern.description || 'Без описания'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${SEVERITY_COLORS[pattern.severity]}`}>
                        {pattern.severity === 1 && 'Низкая'}
                        {pattern.severity === 2 && 'Средняя'}
                        {pattern.severity === 3 && 'Высокая'}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        pattern.is_active
                          ? 'bg-green-100 dark:bg-green-950/30 text-green-800 dark:text-green-400'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-400'
                      }`}>
                        {pattern.is_active ? 'Активен' : 'Неактивен'}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setEditingPattern(pattern)}
                          className="p-2 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                          title="Редактировать"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          onClick={() => handleTogglePattern(pattern.id, pattern.is_active)}
                          className={`p-2 rounded-lg transition-colors ${
                            pattern.is_active
                              ? 'text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/30'
                              : 'text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                          title={pattern.is_active ? 'Деактивировать' : 'Активировать'}
                        >
                          {pattern.is_active ? <Power size={16} /> : <PowerOff size={16} />}
                        </button>
                        <button
                          onClick={() => handleDeletePattern(pattern.id)}
                          className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                          title="Удалить"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </ResponsiveTable>
        )}

        {filteredPatterns.length === 0 && !loading && (
          <div className="text-center py-8">
            <AlertTriangle className="mx-auto h-12 w-12 text-neutral-400 mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">
              {searchTerm || filterType !== 'all' ? 'Паттерны не найдены' : 'Нет паттернов для детекции'}
            </p>
          </div>
        )}
      </div>

      {/* Модальное окно добавления паттерна */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-lg max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Добавить паттерн детекции
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewPattern({
                    pattern_type: 'keyword' as keyof typeof PATTERN_TYPES,
                    pattern_value: '',
                    description: '',
                    severity: 1
                  });
                }}
                className="p-2 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddPattern} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Тип паттерна *
                </label>
                <select
                  value={newPattern.pattern_type}
                  onChange={(e) => setNewPattern(prev => ({ ...prev, pattern_type: e.target.value as any }))}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                  disabled={isSubmitting}
                >
                  {Object.entries(PATTERN_TYPES).map(([key, { label }]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Паттерн *
                </label>
                <textarea
                  value={newPattern.pattern_value}
                  onChange={(e) => setNewPattern(prev => ({ ...prev, pattern_value: e.target.value }))}
                  placeholder={
                    newPattern.pattern_type === 'regex' ? 'Регулярное выражение' :
                    newPattern.pattern_type === 'phone' ? 'Телефон' :
                    newPattern.pattern_type === 'email' ? 'Email' :
                    newPattern.pattern_type === 'url' ? 'https?://example.com' :
                    newPattern.pattern_type === 'keyword' ? 'ключевое слово|другое слово' :
                    'Паттерн для поиска'
                  }
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none font-mono"
                  required
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Описание
                </label>
                <input
                  type="text"
                  value={newPattern.description}
                  onChange={(e) => setNewPattern(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Краткое описание паттерна"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Серьезность *
                </label>
                <select
                  value={newPattern.severity}
                  onChange={(e) => setNewPattern(prev => ({ ...prev, severity: parseInt(e.target.value) as any }))}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                  disabled={isSubmitting}
                >
                  <option value={1}>1 - Низкая (предупреждение)</option>
                  <option value={2}>2 - Средняя (мут/проверка)</option>
                  <option value={3}>3 - Высокая (бан)</option>
                </select>
              </div>

              <div className="flex items-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setNewPattern({
                      pattern_type: 'keyword' as keyof typeof PATTERN_TYPES,
                      pattern_value: '',
                      description: '',
                      severity: 1
                    });
                  }}
                  className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                  disabled={isSubmitting}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newPattern.pattern_value.trim()}
                  className="flex-1 px-4 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
                >
                  {isSubmitting ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader size={16} className="animate-spin" />
                      Добавление...
                    </div>
                  ) : (
                    'Добавить'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Модальное окно редактирования паттерна */}
      {editingPattern && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-lg max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Редактировать паттерн
              </h3>
              <button
                onClick={() => setEditingPattern(null)}
                className="p-2 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              setIsSubmitting(true);
              try {
                await handleUpdatePattern(editingPattern.id, {
                  pattern_value: editingPattern.pattern_value,
                  description: editingPattern.description,
                  severity: editingPattern.severity
                });
                setEditingPattern(null);
              } finally {
                setIsSubmitting(false);
              }
            }} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Тип паттерна
                </label>
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50">
                  {React.createElement(PATTERN_TYPES[editingPattern.pattern_type].icon, { className: "h-4 w-4" })}
                  <span className="text-sm font-medium text-neutral-900 dark:text-white">
                    {PATTERN_TYPES[editingPattern.pattern_type].label}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Паттерн *
                </label>
                <textarea
                  value={editingPattern.pattern_value}
                  onChange={(e) => setEditingPattern(prev => prev ? { ...prev, pattern_value: e.target.value } : null)}
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none font-mono"
                  required
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Описание
                </label>
                <input
                  type="text"
                  value={editingPattern.description || ''}
                  onChange={(e) => setEditingPattern(prev => prev ? { ...prev, description: e.target.value } : null)}
                  placeholder="Краткое описание паттерна"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Серьезность *
                </label>
                <select
                  value={editingPattern.severity}
                  onChange={(e) => setEditingPattern(prev => prev ? { ...prev, severity: parseInt(e.target.value) as any } : null)}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                  disabled={isSubmitting}
                >
                  <option value={1}>1 - Низкая (предупреждение)</option>
                  <option value={2}>2 - Средняя (мут/проверка)</option>
                  <option value={3}>3 - Высокая (бан)</option>
                </select>
              </div>

              <div className="flex items-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingPattern(null)}
                  className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                  disabled={isSubmitting}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !editingPattern.pattern_value.trim()}
                  className="flex-1 px-4 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
                >
                  {isSubmitting ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader size={16} className="animate-spin" />
                      Сохранение...
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2">
                      <Save size={16} />
                      Сохранить
                    </div>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}