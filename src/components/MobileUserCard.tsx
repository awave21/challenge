import React from 'react'
import { User } from '../types/database'
import { Crown, Plus, Ban, Check, Trash2, Shield, ShieldCheck, Loader2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { ru } from 'date-fns/locale'
import { RoleUtils } from '../lib/rolesApi'

interface MobileUserCardProps {
  user: User
  index: number
  onAddPoints: (user: User) => void
  onBlock: (user: User) => void
  onUnblock: (user: User) => void
  onDelete: (user: User) => void
  onToggleAdminRole?: (user: User) => void
  canManageRoles?: boolean
  blockingUsers?: Set<number>
}

export function MobileUserCard({ user, index, onAddPoints, onBlock, onUnblock, onDelete, onToggleAdminRole, canManageRoles, blockingUsers = new Set() }: MobileUserCardProps) {
  const getUserRoles = (user: User): string[] => {
    return user.roles?.map(role => role.name) || []
  }

  const hasAdminRole = (user: User): boolean => {
    return getUserRoles(user).includes('admin')
  }
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-lg p-4 border border-neutral-200 dark:border-neutral-800 space-y-3">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {index < 3 && (
            <Crown size={16} className={`flex-shrink-0 ${
              index === 0 ? 'text-amber-500' : 
              index === 1 ? 'text-neutral-400' : 'text-amber-700'
            }`} />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium text-neutral-900 dark:text-white truncate">
              {user.first_name || 'Unknown'}
              {user.last_name && ` ${user.last_name}`}
            </p>
            {user.username && (
              <p className="text-sm text-neutral-600 dark:text-neutral-400 truncate">
                @{user.username}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 text-sm font-medium flex-shrink-0">
          {user.points}
        </span>
      </div>
      
      <div className="flex items-center justify-between text-sm">
        <span className="text-neutral-600 dark:text-neutral-400">
          ID: {user.telegram_id}
        </span>
        {user.is_blocked ? (
          <span className="inline-flex items-center px-2 py-1 rounded-md bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-xs font-medium">
            Заблокирован
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-1 rounded-md bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 text-xs font-medium">
            Активен
          </span>
        )}
      </div>

      {/* Роли пользователя */}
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

      <div className="text-xs text-neutral-600 dark:text-neutral-400">
        Регистрация: {formatDistanceToNow(new Date(user.joined_at), { addSuffix: true, locale: ru })}
      </div>
      
      <div className="flex items-center gap-2 pt-2">
        <button
          onClick={() => onAddPoints(user)}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-950/50 transition-colors text-sm font-medium min-h-touch"
        >
          <Plus size={16} />
          Баллы
        </button>
        {canManageRoles && onToggleAdminRole && (
          <button
            onClick={() => onToggleAdminRole(user)}
            className={`px-3 py-2.5 rounded-lg transition-colors min-h-touch min-w-touch flex items-center justify-center ${
              hasAdminRole(user)
                ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-950/50'
                : 'bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-950/50'
            }`}
            title={hasAdminRole(user) ? 'Отозвать роль Admin' : 'Назначить роль Admin'}
          >
            {hasAdminRole(user) ? <ShieldCheck size={16} /> : <Shield size={16} />}
          </button>
        )}
        {user.is_blocked ? (
          <button
            onClick={() => onUnblock(user)}
            disabled={blockingUsers.has(user.id)}
            className="px-3 py-2.5 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-950/50 transition-colors min-h-touch min-w-touch flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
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
            onClick={() => onBlock(user)}
            disabled={blockingUsers.has(user.id)}
            className="px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors min-h-touch min-w-touch flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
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
          onClick={() => onDelete(user)}
          className="px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors min-h-touch min-w-touch flex items-center justify-center"
          title="Удалить пользователя"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  )
}