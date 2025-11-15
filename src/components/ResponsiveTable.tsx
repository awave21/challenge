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