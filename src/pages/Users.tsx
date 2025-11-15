import React, { useEffect, useState, useCallback } from 'react'
import { Ban, Check, Crown, Plus, Search, X, Trash2, Shield, ShieldCheck, Loader2, AlertCircle, CheckCircle } from 'lucide-react'
import { userApi } from '../lib/api'
import { rolesApi, RoleUtils } from '../lib/rolesApi'
import type { User } from '../types/database'
import { formatDistanceToNow } from 'date-fns'
import { ru } from 'date-fns/locale'
import { useDatabase } from '../contexts/DatabaseContext'
import { useAuth } from '../contexts/AuthContext'
import { ResponsiveTable } from '../components/ResponsiveTable'
import { MobileUserCard } from '../components/MobileUserCard'
import { useMobileMenu } from '../hooks/useMobileMenu'

export function Users() {
  const { isInitialized } = useDatabase()
  const { isMobile } = useMobileMenu()
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [showManualPointsModal, setShowManualPointsModal] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [pointsAmount, setPointsAmount] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [blockingUsers, setBlockingUsers] = useState<Set<number>>(new Set())

  useEffect(() => {
    if (isInitialized) {
      loadUsers()
    }
  }, [isInitialized])

  const loadUsers = async (search?: string) => {
    setLoading(true)
    console.log('loadUsers called with search:', search)
    try {
      const data = await userApi.getAll(100, 0, search) // Увеличиваем лимит для лучшего UX
      console.log('Users loaded:', data.length, 'users')
      console.log('First user data:', data[0])
      console.log('Users with roles:', data.filter(u => u.roles && u.roles.length > 0))
      setUsers(data)
    } catch (error) {
      console.error('Failed to load users:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
    
    // Очищаем предыдущий таймаут
    if (searchTimeout) {
      clearTimeout(searchTimeout)
      setSearchTimeout(null)
    }
    
    // Устанавливаем новый таймаут для debounce
    const timeout = setTimeout(() => {
      loadUsers(value)
    }, 300)
    
    setSearchTimeout(timeout)
  }

  const clearSearch = () => {
    setSearchQuery('')
    if (searchTimeout) {
      clearTimeout(searchTimeout)
      setSearchTimeout(null)
    }
    loadUsers()
  }

  // Очистка таймаута при размонтировании компонента
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout)
      }
    }
  }, [searchTimeout])

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 5000)
  }

  const handleBlock = async (user: User) => {
    const userName = user.first_name || user.username || `ID ${user.telegram_id}`
    if (window.confirm(`Заблокировать пользователя ${userName}?`)) {
      setBlockingUsers(prev => new Set(prev).add(user.id))
      try {
        await userApi.block(user.id)
        await loadUsers(searchQuery)
        showNotification('success', `Пользователь ${userName} успешно заблокирован`)
      } catch (error: any) {
        console.error('Failed to block user:', error)
        const errorMessage = error.response?.data?.message || error.message || 'Неизвестная ошибка'
        showNotification('error', `Ошибка блокировки пользователя ${userName}: ${errorMessage}`)
      } finally {
        setBlockingUsers(prev => {
          const newSet = new Set(prev)
          newSet.delete(user.id)
          return newSet
        })
      }
    }
  }

  const handleUnblock = async (user: User) => {
    const userName = user.first_name || user.username || `ID ${user.telegram_id}`
    setBlockingUsers(prev => new Set(prev).add(user.id))
    try {
      await userApi.unblock(user.id)
      await loadUsers(searchQuery)
      showNotification('success', `Пользователь ${userName} успешно разблокирован`)
    } catch (error: any) {
      console.error('Failed to unblock user:', error)
      const errorMessage = error.response?.data?.message || error.message || 'Неизвестная ошибка'
      showNotification('error', `Ошибка разблокировки пользователя ${userName}: ${errorMessage}`)
    } finally {
      setBlockingUsers(prev => {
        const newSet = new Set(prev)
        newSet.delete(user.id)
        return newSet
      })
    }
  }

  const handleDelete = async (user: User) => {
    const userName = user.first_name || user.username || `ID ${user.telegram_id}`
    if (window.confirm(`Вы уверены, что хотите ПОЛНОСТЬЮ УДАЛИТЬ пользователя ${userName}?\n\nЭто действие нельзя отменить. Все данные пользователя будут удалены навсегда.`)) {
      try {
        await userApi.delete(user.id)
        await loadUsers(searchQuery)
        console.log(`User ${userName} deleted successfully`)
      } catch (error) {
        console.error('Failed to delete user:', error)
        alert('Ошибка при удалении пользователя. Попробуйте еще раз.')
      }
    }
  }

  const handleAddPoints = (user: User) => {
    setSelectedUser(user)
    setShowManualPointsModal(true)
  }

  const submitPoints = async () => {
    if (!selectedUser || !pointsAmount) return

    const points = parseInt(pointsAmount)
    if (isNaN(points)) return

    try {
      await userApi.addPoints(selectedUser.id, points)
      setShowManualPointsModal(false)
      setPointsAmount('')
      setSelectedUser(null)
      await loadUsers(searchQuery)
    } catch (error) {
      console.error('Failed to add points:', error)
    }
  }

  const toggleAdminRole = async (user: User) => {
    const isAdmin = hasAdminRole(user)
    const action = isAdmin ? 'отзыве' : 'назначении'
    
    if (!window.confirm(`Вы уверены, что хотите ${isAdmin ? 'отозвать роль admin у' : 'назначить роль admin'} пользователя ${user.first_name || user.username}?`)) {
      return
    }

    try {
      if (isAdmin) {
        await rolesApi.revokeRole(user.id, 'admin')
        console.log(`Admin role revoked from user ${user.first_name || user.username}`)
      } else {
        await rolesApi.assignRole(user.id, 'admin')
        console.log(`Admin role assigned to user ${user.first_name || user.username}`)
      }
      
      await loadUsers(searchQuery)
    } catch (error) {
      console.error('Failed to update role:', error)
      alert(`Ошибка при ${action} роли: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`)
    }
  }

  const getUserRoles = (user: User): string[] => {
    return user.roles?.map(role => role.name) || []
  }

  const hasAdminRole = (user: User): boolean => {
    return getUserRoles(user).includes('admin')
  }

  const canManageRoles = (): boolean => {
    if (!currentUser) return false
    return currentUser.role === 'owner' || currentUser.role === 'admin'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">Участники</h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">Управление пользователями бота</p>
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 max-w-md p-4 rounded-lg shadow-lg border transition-all duration-300 ${
          notification.type === 'success'
            ? 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800 text-green-800 dark:text-green-200'
            : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
        }`}>
          <div className="flex items-start gap-3">
            {notification.type === 'success' ? (
              <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="text-sm font-medium">{notification.message}</p>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Search Component */}
      <div className="relative">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400 dark:text-neutral-500" size={20} />
          <input
            type="text"
            placeholder="Поиск по имени, username или Telegram ID..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-10 pr-10 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          />
          {searchQuery && (
            <button
              onClick={clearSearch}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
            >
              <X size={20} />
            </button>
          )}
        </div>
        {searchQuery && (
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">
            {loading ? 'Поиск...' : `Найдено пользователей: ${users.length}`}
          </p>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <ResponsiveTable minWidth="800px">
              <thead className="bg-neutral-50 dark:bg-neutral-800/50 border-b border-neutral-200 dark:border-neutral-800">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Пользователь</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Telegram ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Роли</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Баллы</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Статус</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Дата регистрации</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {(users || []).map((user, idx) => (
                <tr key={user.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/30 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {idx < 3 && (
                        <Crown size={16} className={`
                          ${idx === 0 ? 'text-amber-500' : ''}
                          ${idx === 1 ? 'text-neutral-400' : ''}
                          ${idx === 2 ? 'text-amber-700' : ''}
                        `} />
                      )}
                      <div>
                        <p className="text-sm font-medium text-neutral-900 dark:text-white">
                          {user.first_name || 'Unknown'}
                          {user.last_name && ` ${user.last_name}`}
                        </p>
                        {user.username && (
                          <p className="text-xs text-neutral-600 dark:text-neutral-400">@{user.username}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">{user.telegram_id}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {getUserRoles(user).length > 0 ? (
                        getUserRoles(user).map((roleName) => (
                          <span
                            key={roleName}
                            className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${RoleUtils.getRoleColor(roleName)}`}
                          >
                            {RoleUtils.getRoleIcon(roleName)} {roleName}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-neutral-400 dark:text-neutral-500">Нет ролей</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 text-sm font-medium">
                      {user.points}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {user.is_blocked ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-xs font-medium">
                        Заблокирован
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 text-xs font-medium">
                        Активен
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                    {formatDistanceToNow(new Date(user.joined_at), { addSuffix: true, locale: ru })}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleAddPoints(user)}
                        className="p-3 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors min-h-touch min-w-touch"
                        title="Начислить баллы"
                      >
                        <Plus size={16} />
                      </button>
                      {canManageRoles() && (
                        <button
                          onClick={() => toggleAdminRole(user)}
                          className={`p-3 rounded-lg transition-colors min-h-touch min-w-touch ${
                            hasAdminRole(user)
                              ? 'hover:bg-orange-50 dark:hover:bg-orange-950/30 text-orange-600 dark:text-orange-400'
                              : 'hover:bg-purple-50 dark:hover:bg-purple-950/30 text-purple-600 dark:text-purple-400'
                          }`}
                          title={hasAdminRole(user) ? 'Отозвать роль Admin' : 'Назначить роль Admin'}
                        >
                          {hasAdminRole(user) ? <ShieldCheck size={16} /> : <Shield size={16} />}
                        </button>
                      )}
                      {user.is_blocked ? (
                        <button
                          onClick={() => handleUnblock(user)}
                          disabled={blockingUsers.has(user.id)}
                          className="p-3 rounded-lg hover:bg-green-50 dark:hover:bg-green-950/30 text-green-600 dark:text-green-400 transition-colors min-h-touch min-w-touch disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Разблокировать"
                        >
                          {blockingUsers.has(user.id) ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Check size={16} />
                          )}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleBlock(user)}
                          disabled={blockingUsers.has(user.id)}
                          className="p-3 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 transition-colors min-h-touch min-w-touch disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Заблокировать"
                        >
                          {blockingUsers.has(user.id) ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Ban size={16} />
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(user)}
                        className="p-3 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 transition-colors min-h-touch min-w-touch"
                        title="Удалить пользователя"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            </ResponsiveTable>
          </div>
          
          {/* Mobile Cards */}
          <div className="md:hidden space-y-4">
            {(users || []).map((user, idx) => (
              <MobileUserCard
                key={user.id}
                user={user}
                index={idx}
                onAddPoints={handleAddPoints}
                onBlock={handleBlock}
                onUnblock={handleUnblock}
                onDelete={handleDelete}
                onToggleAdminRole={toggleAdminRole}
                canManageRoles={canManageRoles()}
                blockingUsers={blockingUsers}
              />
            ))}
          </div>
        </>
      )}

      {showManualPointsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-md max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800 transform transition-transform duration-300 ease-out">
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-white mb-4">Начислить баллы</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4">
              Пользователь: <span className="font-medium text-neutral-900 dark:text-white">{selectedUser?.first_name || selectedUser?.username}</span>
            </p>
            <input
              type="number"
              value={pointsAmount}
              onChange={(e) => setPointsAmount(e.target.value)}
              placeholder="Количество баллов"
              className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-touch"
              autoFocus
            />
            <div className="flex items-center gap-3 mt-6">
              <button
                onClick={() => {
                  setShowManualPointsModal(false)
                  setPointsAmount('')
                  setSelectedUser(null)
                }}
                className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors min-h-touch"
              >
                Отмена
              </button>
              <button
                onClick={submitPoints}
                className="flex-1 px-4 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-medium transition-colors min-h-touch"
              >
                Начислить
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
