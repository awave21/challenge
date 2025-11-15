import React, { createContext, useContext, useEffect, useState } from 'react'

interface DatabaseContextType {
  isInitialized: boolean
  error: string | null
}

const DatabaseContext = createContext<DatabaseContextType | undefined>(undefined)

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [isInitialized, setIsInitialized] = useState(true) // Always initialized with REST API
  const [error, setError] = useState<string | null>(null)

  // No database initialization needed - backend handles all database operations
  // This context is maintained for compatibility but no longer performs initialization

  return (
    <DatabaseContext.Provider value={{ isInitialized, error }}>
      {children}
    </DatabaseContext.Provider>
  )
}

export function useDatabase() {
  const context = useContext(DatabaseContext)
  if (context === undefined) {
    throw new Error('useDatabase must be used within DatabaseProvider')
  }
  return context
}
