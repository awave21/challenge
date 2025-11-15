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
          className={`absolute inset-0 transition-all duration-300 text-neutral-700 dark:text-neutral-300 ${
            isOpen ? 'opacity-0 rotate-180 scale-75' : 'opacity-100 rotate-0 scale-100'
          }`}
        />
        <X
          size={24}
          className={`absolute inset-0 transition-all duration-300 text-neutral-700 dark:text-neutral-300 ${
            isOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 rotate-180 scale-75'
          }`}
        />
      </div>
    </button>
  )
}