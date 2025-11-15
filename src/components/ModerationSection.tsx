import React, { useState, useEffect } from 'react';
import {
  Shield,
  AlertTriangle,
  Plus,
  Search,
  Filter,
  Trash2,
  Power,
  PowerOff,
  CheckCircle,
  X,
  Loader,
  Eye,
  RefreshCw
} from 'lucide-react';
import { bannedWordApi } from '../lib/api';
import { ResponsiveTable } from './ResponsiveTable';
import type { BannedWord } from '../types/database';

interface ModerationSectionProps {
  bannedWordsCount: number;
  activeBannedWordsCount: number;
}

export function ModerationSection({ bannedWordsCount, activeBannedWordsCount }: ModerationSectionProps) {
  const [bannedWords, setBannedWords] = useState<BannedWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCheckModal, setShowCheckModal] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [checkText, setCheckText] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{
    contains_banned_words: boolean;
    banned_words_found: string[];
    is_clean: boolean;
  } | null>(null);

  useEffect(() => {
    loadBannedWords();
  }, []);

  const loadBannedWords = async () => {
    setLoading(true);
    try {
      const data = await bannedWordApi.getAll(100); // Получаем все слова для админ панели
      setBannedWords(data);
    } catch (error) {
      console.error('Failed to load banned words:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim()) return;

    setIsSubmitting(true);
    try {
      await bannedWordApi.create(newWord.trim());
      setNewWord('');
      setShowAddModal(false);
      loadBannedWords();
    } catch (error) {
      console.error('Failed to create banned word:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteWord = async (id: number) => {
    if (window.confirm('Удалить это слово из списка запрещённых?')) {
      try {
        await bannedWordApi.delete(id);
        loadBannedWords();
      } catch (error) {
        console.error('Failed to delete banned word:', error);
      }
    }
  };

  const handleToggleWord = async (id: number) => {
    try {
      await bannedWordApi.toggleActive(id);
      loadBannedWords();
    } catch (error) {
      console.error('Failed to toggle banned word:', error);
    }
  };

  const handleCheckText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkText.trim()) return;

    setIsChecking(true);
    try {
      const result = await bannedWordApi.checkText(checkText);
      setCheckResult(result);
    } catch (error) {
      console.error('Failed to check text:', error);
      setCheckResult(null);
    } finally {
      setIsChecking(false);
    }
  };

  const filteredWords = bannedWords.filter(word => {
    const matchesSearch = word.word.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterActive === 'all' ||
      (filterActive === 'active' && word.is_active) ||
      (filterActive === 'inactive' && !word.is_active);
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6">
      {/* Заголовок раздела модерации */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-purple-600" />
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Модерация контента
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Контроль спама и запрещённых слов в канале
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => setShowCheckModal(true)}
              className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-medium transition-colors text-sm min-h-touch"
            >
              <Eye size={16} />
              Проверить текст
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-600 text-white font-medium transition-colors min-h-touch"
            >
              <Plus size={18} />
              Добавить слово
            </button>
          </div>
        </div>

        {/* Статистика модерации */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <span className="text-sm font-medium text-neutral-900 dark:text-white">
                Всего слов
              </span>
            </div>
            <span className="text-lg font-bold text-red-600">{bannedWordsCount}</span>
          </div>
          <div className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <div className="flex items-center gap-3">
              <Power className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium text-neutral-900 dark:text-white">
                Активных
              </span>
            </div>
            <span className="text-lg font-bold text-green-600">{activeBannedWordsCount}</span>
          </div>
          <div className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-neutral-900 dark:text-white">
                Чистых проверок
              </span>
            </div>
            <span className="text-lg font-bold text-blue-600">Сегодня</span>
          </div>
        </div>

        {/* Поиск и фильтры */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Поиск запрещённых слов..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-purple-500 min-h-touch"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setFilterActive('all')}
              className={`px-3 py-2 rounded-xl font-medium transition-colors text-sm min-h-touch ${
                filterActive === 'all'
                  ? 'bg-purple-500 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              Все
            </button>
            <button
              onClick={() => setFilterActive('active')}
              className={`px-3 py-2 rounded-xl font-medium transition-colors text-sm min-h-touch ${
                filterActive === 'active'
                  ? 'bg-green-500 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              Активные
            </button>
            <button
              onClick={() => setFilterActive('inactive')}
              className={`px-3 py-2 rounded-xl font-medium transition-colors text-sm min-h-touch ${
                filterActive === 'inactive'
                  ? 'bg-red-500 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              Неактивные
            </button>
          </div>
        </div>

        {/* Таблица запрещённых слов */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-500"></div>
          </div>
        ) : (
          <ResponsiveTable minWidth="600px">
            <thead className="bg-neutral-50 dark:bg-neutral-800/50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Слово
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Статус
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Дата добавления
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {filteredWords.map((word) => (
                <tr key={word.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                  <td className="px-4 py-4 whitespace-nowrap">
                    <span className="text-sm font-medium text-neutral-900 dark:text-white">
                      {word.word}
                    </span>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      word.is_active
                        ? 'bg-green-100 dark:bg-green-950/30 text-green-800 dark:text-green-400'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-400'
                    }`}>
                      {word.is_active ? 'Активно' : 'Неактивно'}
                    </span>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-neutral-500 dark:text-neutral-400">
                    {new Date(word.created_at).toLocaleDateString('ru-RU')}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleToggleWord(word.id)}
                        className={`p-2 rounded-lg transition-colors ${
                          word.is_active
                            ? 'text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/30'
                            : 'text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                        title={word.is_active ? 'Деактивировать' : 'Активировать'}
                      >
                        {word.is_active ? <Power size={16} /> : <PowerOff size={16} />}
                      </button>
                      <button
                        onClick={() => handleDeleteWord(word.id)}
                        className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                        title="Удалить"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        )}

        {filteredWords.length === 0 && !loading && (
          <div className="text-center py-8">
            <AlertTriangle className="mx-auto h-12 w-12 text-neutral-400 mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">
              {searchTerm || filterActive !== 'all'
                ? 'Нет слов, соответствующих фильтрам'
                : 'Нет запрещённых слов в списке'
              }
            </p>
          </div>
        )}
      </div>

      {/* Модальное окно добавления слова */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-md max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800 transform transition-transform duration-300 ease-out">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Добавить запрещённое слово
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewWord('');
                }}
                className="p-2 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddWord}>
              <input
                type="text"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                placeholder="Введите запрещённое слово"
                className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-purple-500 min-h-touch mb-4"
                autoFocus
                disabled={isSubmitting}
              />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setNewWord('');
                  }}
                  className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors min-h-touch"
                  disabled={isSubmitting}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newWord.trim()}
                  className="flex-1 px-4 py-3 rounded-xl bg-purple-500 hover:bg-purple-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors min-h-touch"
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

      {/* Модальное окно проверки текста */}
      {showCheckModal && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-lg max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800 transform transition-transform duration-300 ease-out">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Проверка текста на спам
              </h3>
              <button
                onClick={() => {
                  setShowCheckModal(false);
                  setCheckText('');
                  setCheckResult(null);
                }}
                className="p-2 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCheckText}>
              <textarea
                value={checkText}
                onChange={(e) => setCheckText(e.target.value)}
                placeholder="Введите текст для проверки на запрещённые слова..."
                className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px] resize-none mb-4"
                disabled={isChecking}
              />
              <div className="flex items-center gap-3 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCheckModal(false);
                    setCheckText('');
                    setCheckResult(null);
                  }}
                  className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors min-h-touch"
                  disabled={isChecking}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isChecking || !checkText.trim()}
                  className="flex-1 px-4 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors min-h-touch"
                >
                  {isChecking ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader size={16} className="animate-spin" />
                      Проверка...
                    </div>
                  ) : (
                    'Проверить'
                  )}
                </button>
              </div>
            </form>

            {checkResult && (
              <div className={`p-4 rounded-xl border ${
                checkResult.is_clean
                  ? 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800'
                  : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  {checkResult.is_clean ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={`font-medium ${
                    checkResult.is_clean
                      ? 'text-green-800 dark:text-green-400'
                      : 'text-red-800 dark:text-red-400'
                  }`}>
                    {checkResult.is_clean ? 'Текст чистый' : 'Найдены запрещённые слова'}
                  </span>
                </div>
                {!checkResult.is_clean && (
                  <div className="text-sm text-red-700 dark:text-red-300">
                    <strong>Найденные слова:</strong> {checkResult.banned_words_found.join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}