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
