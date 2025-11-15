import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Search,
  Trash2,
  Shield,
  User,
  Calendar,
  AlertCircle,
  CheckCircle,
  Loader,
  X
} from 'lucide-react';
import { moderationApi } from '../lib/moderationApi';
import { ResponsiveTable } from './ResponsiveTable';
import type { ModerationWhitelist } from '../types/telegram';

interface WhitelistManagementProps {
  onStatsUpdate?: () => void;
}

export function WhitelistManagement({ onStatsUpdate }: WhitelistManagementProps) {
  const [whitelist, setWhitelist] = useState<ModerationWhitelist[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newUser, setNewUser] = useState({
    telegram_id: '',
    username: '',
    first_name: '',
    last_name: '',
    reason: ''
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    total: 0
  });

  useEffect(() => {
    loadWhitelist();
  }, [pagination.page]);

  const loadWhitelist = async () => {
    setLoading(true);
    try {
      const data = await moderationApi.getWhitelist(pagination.page, pagination.limit);
      // Проверяем структуру ответа - API возвращает объект с data и total
      if (data && typeof data === 'object' && Array.isArray(data.data)) {
        setWhitelist(data.data);
        setPagination(prev => ({ ...prev, total: data.total || 0 }));
      } else if (Array.isArray(data)) {
        // Fallback для случая, если API вернет массив напрямую
        setWhitelist(data);
        setPagination(prev => ({ ...prev, total: data.length }));
      } else {
        console.error('Unexpected whitelist data format:', data);
        setWhitelist([]);
      }
    } catch (error) {
      console.error('Failed to load whitelist:', error);
      setWhitelist([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.telegram_id.trim()) return;

    setIsSubmitting(true);
    try {
      await moderationApi.addToWhitelist({
        telegram_id: parseInt(newUser.telegram_id),
        username: newUser.username || undefined,
        first_name: newUser.first_name || undefined,
        last_name: newUser.last_name || undefined,
        reason: newUser.reason || undefined
      });
      
      setNewUser({
        telegram_id: '',
        username: '',
        first_name: '',
        last_name: '',
        reason: ''
      });
      setShowAddModal(false);
      loadWhitelist();
      onStatsUpdate?.();
    } catch (error) {
      console.error('Failed to add user to whitelist:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveUser = async (id: number) => {
    if (window.confirm('Удалить пользователя из белого списка?')) {
      try {
        await moderationApi.removeFromWhitelist(id);
        loadWhitelist();
        onStatsUpdate?.();
      } catch (error) {
        console.error('Failed to remove user from whitelist:', error);
      }
    }
  };

  const filteredWhitelist = whitelist.filter(user => {
    const searchLower = searchTerm.toLowerCase();
    return (
      user.username?.toLowerCase().includes(searchLower) ||
      user.first_name?.toLowerCase().includes(searchLower) ||
      user.last_name?.toLowerCase().includes(searchLower) ||
      user.telegram_id.toString().includes(searchLower)
    );
  });

  return (
    <div className="space-y-6">
      {/* Заголовок и управление */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-green-600" />
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Белый список пользователей
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Пользователи, которым разрешена реклама
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-green-500 hover:bg-green-600 text-white font-medium transition-colors w-full sm:w-auto min-h-touch"
          >
            <UserPlus size={18} />
            <span className="sm:inline">Добавить пользователя</span>
          </button>
        </div>

        {/* Поиск */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Поиск по имени, username или Telegram ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>

        {/* Таблица белого списка */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-green-500"></div>
          </div>
        ) : (
          <ResponsiveTable minWidth="700px">
            <thead className="bg-neutral-50 dark:bg-neutral-800/50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Пользователь
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Telegram ID
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Причина
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Добавлен
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {filteredWhitelist.map((user) => (
                <tr key={user.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0">
                        <div className="h-8 w-8 rounded-full bg-green-100 dark:bg-green-950/30 flex items-center justify-center">
                          <User className="h-4 w-4 text-green-600 dark:text-green-400" />
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-medium text-neutral-900 dark:text-white">
                          {user.first_name} {user.last_name}
                        </div>
                        {user.username && (
                          <div className="text-sm text-neutral-500 dark:text-neutral-400">
                            @{user.username}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-neutral-900 dark:text-white font-mono">
                    {user.telegram_id}
                  </td>
                  <td className="px-4 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                    {user.reason || 'Не указана'}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-neutral-500 dark:text-neutral-400">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {new Date(user.created_at).toLocaleDateString('ru-RU')}
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => handleRemoveUser(user.id)}
                      className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                      title="Удалить из белого списка"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        )}

        {filteredWhitelist.length === 0 && !loading && (
          <div className="text-center py-8">
            <Shield className="mx-auto h-12 w-12 text-neutral-400 mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">
              {searchTerm ? 'Пользователи не найдены' : 'Белый список пуст'}
            </p>
          </div>
        )}

        {/* Пагинация */}
        {pagination.total > pagination.limit && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-6 pt-6 border-t border-neutral-200 dark:border-neutral-800">
            <div className="text-sm text-neutral-600 dark:text-neutral-400 text-center sm:text-left">
              Показано {Math.min(pagination.limit, filteredWhitelist.length)} из {pagination.total}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page === 1}
                className="px-4 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed min-h-touch"
              >
                Назад
              </button>
              <span className="px-3 py-2 text-sm text-neutral-600 dark:text-neutral-400">
                {pagination.page} из {Math.ceil(pagination.total / pagination.limit)}
              </span>
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page >= Math.ceil(pagination.total / pagination.limit)}
                className="px-4 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed min-h-touch"
              >
                Далее
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Модальное окно добавления пользователя */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-md max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                Добавить в белый список
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewUser({
                    telegram_id: '',
                    username: '',
                    first_name: '',
                    last_name: '',
                    reason: ''
                  });
                }}
                className="p-2 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Telegram ID *
                </label>
                <input
                  type="number"
                  value={newUser.telegram_id}
                  onChange={(e) => setNewUser(prev => ({ ...prev, telegram_id: e.target.value }))}
                  placeholder="123456789"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Username
                </label>
                <input
                  type="text"
                  value={newUser.username}
                  onChange={(e) => setNewUser(prev => ({ ...prev, username: e.target.value }))}
                  placeholder="username (без @)"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-green-500"
                  disabled={isSubmitting}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Имя
                  </label>
                  <input
                    type="text"
                    value={newUser.first_name}
                    onChange={(e) => setNewUser(prev => ({ ...prev, first_name: e.target.value }))}
                    placeholder="Имя"
                    className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-green-500"
                    disabled={isSubmitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Фамилия
                  </label>
                  <input
                    type="text"
                    value={newUser.last_name}
                    onChange={(e) => setNewUser(prev => ({ ...prev, last_name: e.target.value }))}
                    placeholder="Фамилия"
                    className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-green-500"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Причина добавления
                </label>
                <textarea
                  value={newUser.reason}
                  onChange={(e) => setNewUser(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="Укажите причину добавления в белый список..."
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
                  disabled={isSubmitting}
                />
              </div>

              <div className="flex items-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setNewUser({
                      telegram_id: '',
                      username: '',
                      first_name: '',
                      last_name: '',
                      reason: ''
                    });
                  }}
                  className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                  disabled={isSubmitting}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newUser.telegram_id.trim()}
                  className="flex-1 px-4 py-3 rounded-xl bg-green-500 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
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
    </div>
  );
}