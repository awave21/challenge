# Руководство по миграции компонентов для мобильной адаптации

## Этапы миграции

### Этап 1: Базовая инфраструктура (Критический)

#### 1.1 Обновление Tailwind конфигурации
```javascript
// tailwind.config.js - ДОБАВИТЬ
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      screens: {
        'xs': '475px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
      },
      spacing: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      minHeight: {
        'touch': '44px',
      },
      minWidth: {
        'touch': '44px',
      }
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('tailwind-scrollbar'),
  ],
}
```

#### 1.2 Создание хука useMobileMenu
```typescript
// src/hooks/useMobileMenu.ts - СОЗДАТЬ НОВЫЙ ФАЙЛ
import { useEffect, useState, useCallback } from 'react'

const MOBILE_BREAKPOINT = 768

export function useMobileMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  const checkMobile = useCallback(() => {
    const mobile = window.innerWidth < MOBILE_BREAKPOINT
    setIsMobile(mobile)
    if (!mobile && isOpen) {
      setIsOpen(false)
    }
  }, [isOpen])

  useEffect(() => {
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [checkMobile])

  useEffect(() => {
    if (isMobile && isOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = 'unset'
      }
    }
  }, [isMobile, isOpen])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isOpen])

  const toggle = useCallback(() => setIsOpen(prev => !prev), [])
  const close = useCallback(() => setIsOpen(false), [])

  return { isOpen, isMobile, toggle, close }
}
```

#### 1.3 Создание MobileMenuButton
```typescript
// src/components/MobileMenuButton.tsx - СОЗДАТЬ НОВЫЙ ФАЙЛ
import React from 'react'
import { Menu, X } from 'lucide-react'

interface MobileMenuButtonProps {
  isOpen: boolean
  onClick: () => void
}

export function MobileMenuButton({ isOpen, onClick }: MobileMenuButtonProps) {
  return (
    <button
      onClick={onClick}
      className="md:hidden p-3 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors duration-200 min-h-touch min-w-touch flex items-center justify-center touch-manipulation"
      aria-label={isOpen ? 'Закрыть меню' : 'Открыть меню'}
      aria-expanded={isOpen}
    >
      <div className="relative w-6 h-6">
        <Menu 
          size={24} 
          className={`absolute inset-0 transition-all duration-300 ${
            isOpen ? 'opacity-0 rotate-180 scale-75' : 'opacity-100 rotate-0 scale-100'
          }`}
        />
        <X 
          size={24} 
          className={`absolute inset-0 transition-all duration-300 ${
            isOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 rotate-180 scale-75'
          }`}
        />
      </div>
    </button>
  )
}
```

### Этап 2: Адаптация Layout и Sidebar

#### 2.1 Обновление Layout.tsx
```typescript
// src/components/Layout.tsx - ИЗМЕНЕНИЯ
import React from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { ThemeToggle } from './ThemeToggle'
import { MobileMenuButton } from './MobileMenuButton'
import { useTheme } from '../hooks/useTheme'
import { useMobileMenu } from '../hooks/useMobileMenu'

export function Layout() {
  const { mode, setTheme } = useTheme()
  const { isOpen, isMobile, toggle, close } = useMobileMenu()

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-black flex">
      {/* Mobile Overlay */}
      {isMobile && isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={close}
        />
      )}

      {/* Sidebar */}
      <Sidebar isOpen={isOpen} isMobile={isMobile} onClose={close} />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 px-4 md:px-6 py-4">
          <div className="flex items-center justify-between">
            <MobileMenuButton isOpen={isOpen} onClick={toggle} />
            <div className="flex items-center">
              <ThemeToggle currentMode={mode} onThemeChange={setTheme} />
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 overflow-auto">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
```

#### 2.2 Обновление Sidebar.tsx
```typescript
// src/components/Sidebar.tsx - ИЗМЕНЕНИЯ В ИНТЕРФЕЙСЕ И КЛАССАХ

// ДОБАВИТЬ в интерфейс:
interface SidebarProps {
  isOpen?: boolean
  isMobile?: boolean
  onClose?: () => void
}

// ИЗМЕНИТЬ основной JSX:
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
      {/* Остальной код остается тот же, но добавить onClick={handleNavClick} к NavLink */}
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            onClick={handleNavClick} // ДОБАВИТЬ ЭТУ СТРОКУ
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl transition-colors min-h-touch ${
                isActive
                  ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
              }`
            }
          >
            {/* Остальной код NavLink */}
          </NavLink>
        ))}
      </nav>
      {/* Остальной код компонента */}
    </aside>
  )
}
```

### Этап 3: Адаптация Grid-сеток в дашбордах

#### 3.1 Обновление AdminDashboard.tsx
```typescript
// src/pages/dashboards/AdminDashboard.tsx - ИЗМЕНЕНИЯ В GRID КЛАССАХ

// ЗАМЕНИТЬ все grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 НА:
<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">

// ЗАМЕНИТЬ grid-cols-1 lg:grid-cols-2 НА:
<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

// ЗАМЕНИТЬ grid-cols-1 md:grid-cols-2 lg:grid-cols-4 НА:
<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">

// ЗАМЕНИТЬ grid-cols-1 md:grid-cols-3 НА:
<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
```

#### 3.2 Аналогичные изменения в других дашбордах
- `src/pages/dashboards/OwnerDashboard.tsx`
- `src/pages/dashboards/UserDashboard.tsx`
- `src/pages/RoleDashboard.tsx`
- `src/pages/Dashboard.tsx`

### Этап 4: Адаптация таблиц

#### 4.1 Создание ResponsiveTable
```typescript
// src/components/ResponsiveTable.tsx - СОЗДАТЬ НОВЫЙ ФАЙЛ
import React, { useRef, useState, useEffect } from 'react'

interface ResponsiveTableProps {
  children: React.ReactNode
  className?: string
  minWidth?: string
}

export function ResponsiveTable({ 
  children, 
  className = '', 
  minWidth = '600px' 
}: ResponsiveTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const checkScroll = () => {
    const element = scrollRef.current
    if (!element) return

    setCanScrollLeft(element.scrollLeft > 0)
    setCanScrollRight(
      element.scrollLeft < element.scrollWidth - element.clientWidth
    )
  }

  useEffect(() => {
    checkScroll()
    const element = scrollRef.current
    if (element) {
      element.addEventListener('scroll', checkScroll)
      window.addEventListener('resize', checkScroll)
      return () => {
        element.removeEventListener('scroll', checkScroll)
        window.removeEventListener('resize', checkScroll)
      }
    }
  }, [])

  return (
    <div className="relative">
      {canScrollLeft && (
        <div className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-white dark:from-neutral-900 to-transparent z-10 pointer-events-none" />
      )}
      {canScrollRight && (
        <div className="absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-l from-white dark:from-neutral-900 to-transparent z-10 pointer-events-none" />
      )}
      
      <div 
        ref={scrollRef}
        className="overflow-x-auto scrollbar-thin scrollbar-thumb-neutral-300 dark:scrollbar-thumb-neutral-600"
      >
        <table 
          className={`w-full ${className}`}
          style={{ minWidth }}
        >
          {children}
        </table>
      </div>
    </div>
  )
}
```

#### 4.2 Обновление Users.tsx
```typescript
// src/pages/Users.tsx - ОБЕРНУТЬ ТАБЛИЦУ В ResponsiveTable

import { ResponsiveTable } from '../components/ResponsiveTable'

// ЗАМЕНИТЬ:
<div className="overflow-x-auto">
  <table className="w-full">
    {/* содержимое таблицы */}
  </table>
</div>

// НА:
<ResponsiveTable minWidth="800px">
  {/* содержимое таблицы */}
</ResponsiveTable>

// ТАКЖЕ ОБНОВИТЬ РАЗМЕРЫ КНОПОК:
// ЗАМЕНИТЬ p-2 НА p-3 для всех кнопок действий
// ДОБАВИТЬ min-h-touch min-w-touch к кнопкам
```

### Этап 5: Адаптация модальных окон

#### 5.1 Обновление модальных окон в Users.tsx
```typescript
// src/pages/Users.tsx - ИЗМЕНЕНИЯ В МОДАЛЬНОМ ОКНЕ

// ЗАМЕНИТЬ:
<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
  <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 max-w-md w-full border border-neutral-200 dark:border-neutral-800">

// НА:
<div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
  <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-md max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800 transform transition-transform duration-300 ease-out">
```

#### 5.2 Аналогичные изменения в других модальных окнах
- `src/pages/Challenges.tsx`
- `src/pages/Settings.tsx`

### Этап 6: Адаптация форм

#### 6.1 Обновление форм в Challenges.tsx
```typescript
// src/pages/Challenges.tsx - ИЗМЕНЕНИЯ В GRID ФОРМЫ

// ЗАМЕНИТЬ:
<div className="grid grid-cols-2 gap-4">

// НА:
<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
```

#### 6.2 Обновление форм в LoginPage.tsx
```typescript
// src/pages/LoginPage.tsx - АНАЛОГИЧНЫЕ ИЗМЕНЕНИЯ

// ЗАМЕНИТЬ:
<div className="grid grid-cols-2 gap-4">

// НА:
<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

// ТАКЖЕ ОБНОВИТЬ РАЗМЕРЫ ПОЛЕЙ ВВОДА:
// ДОБАВИТЬ min-h-touch к input элементам
```

### Этап 7: Создание мобильных карточек

#### 7.1 Создание MobileUserCard
```typescript
// src/components/MobileUserCard.tsx - СОЗДАТЬ НОВЫЙ ФАЙЛ
import React from 'react'
import { User } from '../types/database'
import { Crown, Plus, Ban, Check } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { ru } from 'date-fns/locale'

interface MobileUserCardProps {
  user: User
  index: number
  onAddPoints: (user: User) => void
  onBlock: (user: User) => void
  onUnblock: (user: User) => void
}

export function MobileUserCard({ user, index, onAddPoints, onBlock, onUnblock }: MobileUserCardProps) {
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
        {user.is_blocked ? (
          <button
            onClick={() => onUnblock(user)}
            className="px-3 py-2.5 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-950/50 transition-colors min-h-touch min-w-touch flex items-center justify-center"
            title="Разблокировать"
          >
            <Check size={16} />
          </button>
        ) : (
          <button
            onClick={() => onBlock(user)}
            className="px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors min-h-touch min-w-touch flex items-center justify-center"
            title="Заблокировать"
          >
            <Ban size={16} />
          </button>
        )}
      </div>
    </div>
  )
}
```

#### 7.2 Интеграция MobileUserCard в Users.tsx
```typescript
// src/pages/Users.tsx - ДОБАВИТЬ УСЛОВНЫЙ РЕНДЕРИНГ

import { MobileUserCard } from '../components/MobileUserCard'
import { useMobileMenu } from '../hooks/useMobileMenu'

// ДОБАВИТЬ В КОМПОНЕНТ:
const { isMobile } = useMobileMenu()

// ЗАМЕНИТЬ ТАБЛИЦУ НА УСЛОВНЫЙ РЕНДЕРИНГ:
{loading ? (
  <div className="flex items-center justify-center py-12">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
  </div>
) : (
  <>
    {/* Desktop Table */}
    <div className="hidden md:block">
      <ResponsiveTable minWidth="800px">
        {/* существующая таблица */}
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
        />
      ))}
    </div>
  </>
)}
```

## Порядок внедрения

### Неделя 1: Базовая инфраструктура
1. Обновить Tailwind конфигурацию
2. Создать useMobileMenu хук
3. Создать MobileMenuButton компонент
4. Обновить Layout и Sidebar

### Неделя 2: Адаптация контента
1. Исправить все grid-сетки в дашбордах
2. Создать ResponsiveTable
3. Обновить модальные окна
4. Адаптировать формы

### Неделя 3: Мобильные компоненты
1. Создать MobileUserCard
2. Интегрировать мобильные карточки
3. Создать MobileChallengeCard
4. Тестирование на устройствах

### Неделя 4: Полировка и оптимизация
1. Touch-friendly элементы
2. Производительность
3. Accessibility
4. Финальное тестирование

## Критерии готовности

- [ ] Все страницы корректно отображаются на экранах от 320px
- [ ] Навигация работает на всех устройствах
- [ ] Таблицы не обрезаются
- [ ] Модальные окна адаптивны
- [ ] Формы удобны для заполнения на мобильных
- [ ] Touch-элементы не менее 44px
- [ ] Lighthouse Mobile Score > 85
- [ ] Нет горизонтального скролла (кроме таблиц)