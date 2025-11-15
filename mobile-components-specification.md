# Техническая спецификация мобильных компонентов

## 1. Компонент MobileMenuButton

### Назначение
Кнопка для открытия/закрытия мобильного меню с анимированной иконкой.

### Технические требования
- Размер touch-области: минимум 44x44px
- Анимация перехода между иконками Menu/X
- Поддержка accessibility (ARIA-labels)
- Скрытие на desktop (md:hidden)

### Код компонента
```typescript
import React from 'react'
import { Menu, X } from 'lucide-react'

interface MobileMenuButtonProps {
  isOpen: boolean
  onClick: () => void
  className?: string
}

export function MobileMenuButton({ isOpen, onClick, className = '' }: MobileMenuButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`
        md:hidden 
        p-3 
        rounded-lg 
        hover:bg-neutral-100 
        dark:hover:bg-neutral-800 
        transition-colors 
        duration-200
        min-h-[44px] 
        min-w-[44px]
        flex 
        items-center 
        justify-center
        touch-manipulation
        ${className}
      `}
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

## 2. Хук useMobileMenu

### Назначение
Управление состоянием мобильного меню с автоматическим определением размера экрана.

### Функциональность
- Отслеживание размера экрана
- Автоматическое закрытие меню при переходе на desktop
- Блокировка скролла при открытом меню
- Закрытие по Escape

### Код хука
```typescript
import { useEffect, useState, useCallback } from 'react'

const MOBILE_BREAKPOINT = 768

export function useMobileMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  const checkMobile = useCallback(() => {
    const mobile = window.innerWidth < MOBILE_BREAKPOINT
    setIsMobile(mobile)
    
    // Автоматически закрываем меню при переходе на desktop
    if (!mobile && isOpen) {
      setIsOpen(false)
    }
  }, [isOpen])

  useEffect(() => {
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [checkMobile])

  // Блокировка скролла при открытом мобильном меню
  useEffect(() => {
    if (isMobile && isOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = 'unset'
      }
    }
  }, [isMobile, isOpen])

  // Закрытие по Escape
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
  const open = useCallback(() => setIsOpen(true), [])

  return { 
    isOpen, 
    isMobile, 
    toggle, 
    close, 
    open 
  }
}
```

## 3. Адаптивный Sidebar

### Изменения в существующем компоненте
- Условное позиционирование (fixed на мобильных, static на desktop)
- Анимация slide-in/slide-out
- Overlay для мобильных
- Автоматическое закрытие при клике на ссылку

### Ключевые CSS классы
```typescript
const sidebarClasses = `
  ${isMobile 
    ? `
        fixed inset-y-0 left-0 z-50 w-64 
        transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `
    : 'w-64 relative'
  } 
  bg-white dark:bg-neutral-900 
  border-r border-neutral-200 dark:border-neutral-800 
  flex flex-col
`
```

## 4. ResponsiveTable компонент

### Назначение
Универсальная обертка для таблиц с горизонтальным скроллом на мобильных.

### Особенности
- Горизонтальный скролл с индикаторами
- Sticky заголовки
- Минимальная ширина для читаемости

### Код компонента
```typescript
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
      return () => element.removeEventListener('scroll', checkScroll)
    }
  }, [])

  return (
    <div className="relative">
      {/* Scroll indicators */}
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

## 5. MobileCard компоненты

### MobileUserCard
Карточка пользователя для мобильного отображения вместо строки таблицы.

### MobileChallengeCard
Компактная карточка задания с основной информацией.

### Общие принципы
- Максимум информации в минимальном пространстве
- Touch-friendly кнопки (минимум 44px)
- Четкая визуальная иерархия
- Быстрые действия в одно касание

## 6. Адаптивные модальные окна

### Изменения
- Полноэкранные на очень маленьких экранах (< 480px)
- Учет safe-area для iOS
- Улучшенная прокрутка контента
- Жесты для закрытия (swipe down)

### CSS классы
```typescript
const modalClasses = `
  fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4
`

const modalContentClasses = `
  bg-white dark:bg-neutral-900 
  w-full sm:w-auto sm:max-w-md lg:max-w-lg
  rounded-t-2xl sm:rounded-2xl 
  max-h-[90vh] sm:max-h-[80vh]
  overflow-hidden
  transform transition-transform duration-300 ease-out
  ${isOpen ? 'translate-y-0' : 'translate-y-full sm:translate-y-0 sm:scale-95'}
`
```

## 7. Touch-friendly элементы

### Кнопки
- Минимальный размер: 44x44px
- Увеличенный padding: px-4 py-3
- Четкие границы между элементами
- Haptic feedback (где поддерживается)

### Формы
- Увеличенные поля ввода
- Четкие лейблы
- Автофокус на мобильных
- Виртуальная клавиатура оптимизирована

### Навигация
- Breadcrumbs скрываются на мобильных
- Табы превращаются в dropdown
- Пагинация упрощается

## 8. Производительность

### Оптимизации
- Lazy loading для тяжелых компонентов
- Виртуализация длинных списков
- Debounce для поиска
- Минимизация re-renders

### Метрики
- First Contentful Paint < 1.5s
- Largest Contentful Paint < 2.5s
- Cumulative Layout Shift < 0.1
- First Input Delay < 100ms

## 9. Accessibility

### Требования
- Все интерактивные элементы доступны с клавиатуры
- ARIA-labels для всех кнопок
- Правильная семантика HTML
- Контрастность не менее 4.5:1
- Поддержка screen readers

### Тестирование
- axe-core для автоматических проверок
- Ручное тестирование с VoiceOver/TalkBack
- Навигация только с клавиатуры
- Тестирование с увеличенным шрифтом

## 10. Прогрессивные улучшения

### PWA возможности
- Service Worker для кэширования
- Offline-режим для критических функций
- Push-уведомления
- Установка как приложение

### Нативные возможности
- Haptic feedback
- Device orientation
- Touch gestures
- Camera access (для QR-кодов)