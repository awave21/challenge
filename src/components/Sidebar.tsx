import React from 'react'
import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Users, Target, Trophy, Settings, Bot, LogOut, User, Shield } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

type UserRole = 'user' | 'admin' | 'owner'

const getNavItemsForRole = (userRole: UserRole) => {
  const baseItems = [
    { path: '/', label: 'Панель', icon: LayoutDashboard, roles: ['owner', 'admin', 'user'] }
  ]

  const roleSpecificItems = [
    { path: '/users', label: 'Участники', icon: Users, roles: ['owner', 'admin'] },
    { path: '/challenges', label: 'Задания', icon: Target, roles: ['owner', 'admin', 'user'] },
    { path: '/moderation', label: 'Модерация', icon: Shield, roles: ['owner', 'admin'] },
    { path: '/leaderboard', label: 'Лидеры', icon: Trophy, roles: ['owner', 'admin', 'user'] },
    { path: '/settings', label: 'Настройки', icon: Settings, roles: ['owner'] }
  ]
  
  return [...baseItems, ...roleSpecificItems].filter(item =>
    item.roles.includes(userRole)
  )
}

interface SidebarProps {
  isOpen?: boolean
  isMobile?: boolean
  onClose?: () => void
}

export function Sidebar({ isOpen = false, isMobile = false, onClose }: SidebarProps = {}) {
  const { user, logout } = useAuth()
  
  if (!user) {
    return null
  }

  const navItems = getNavItemsForRole(user.role || 'user')

  const handleLogout = () => {
    logout()
  }

  const handleNavClick = () => {
    if (isMobile && onClose) {
      onClose()
    }
  }

  const getRoleDisplayName = (role: UserRole) => {
    switch (role) {
      case 'owner': return 'Владелец'
      case 'admin': return 'Администратор'
      case 'user': return 'Участник'
      default: return 'Пользователь'
    }
  }

  return (
    <aside className={`
      ${isMobile
        ? `fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 ease-in-out ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`
        : 'w-64'
      }
      bg-white dark:bg-neutral-900 border-r border-neutral-200 dark:border-neutral-800 flex flex-col
    `}>
      <div className="p-6 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center">
            <Bot size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-neutral-900 dark:text-white">AppChallange</h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">Управление каналами </p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            onClick={handleNavClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl transition-colors min-h-touch ${
                isActive
                  ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon size={20} />
                <span className="text-sm font-medium">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
        {/* User Info */}
        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
              <User size={16} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-neutral-900 dark:text-white truncate">
                {user.username || user.first_name}
              </p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                {getRoleDisplayName(user.role || 'user')}
              </p>
            </div>
          </div>
        </div>

        {/* Bot Status */}
        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
          <p className="text-xs font-medium text-neutral-900 dark:text-white mb-1">Статус бота</p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-neutral-600 dark:text-neutral-400">Активен</span>
          </div>
        </div>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-neutral-600 dark:text-neutral-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 transition-colors min-h-touch"
        >
          <LogOut size={16} />
          <span className="text-sm font-medium">Выйти</span>
        </button>
      </div>
    </aside>
  )
}
