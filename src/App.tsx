import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { DatabaseProvider } from './contexts/DatabaseContext'
import { AuthProvider } from './contexts/AuthContext'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Layout } from './components/Layout'
import { LoginPage } from './pages/LoginPage'
import { RoleDashboard } from './pages/RoleDashboard'
import { Users } from './pages/Users'
import { Challenges } from './pages/Challenges'
import { Moderation } from './pages/Moderation'
import { Leaderboard } from './pages/Leaderboard'
import { Settings } from './pages/Settings'
import { OwnerRoute, AdminRoute, UserRoute } from './components/ProtectedRoute'

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DatabaseProvider>
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/login" element={<LoginPage />} />
              
              {/* Protected routes - Layout is protected once, children inherit protection */}
              <Route path="/" element={<UserRoute><Layout /></UserRoute>}>
                <Route index element={<RoleDashboard />} />
                <Route path="users" element={<AdminRoute><Users /></AdminRoute>} />
                <Route path="challenges" element={<UserRoute><Challenges /></UserRoute>} />
                <Route path="moderation" element={<AdminRoute><Moderation /></AdminRoute>} />
                <Route path="leaderboard" element={<UserRoute><Leaderboard /></UserRoute>} />
                <Route path="settings" element={<OwnerRoute><Settings /></OwnerRoute>} />
              </Route>
              
              {/* Fallback for unknown routes */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </DatabaseProvider>
      </AuthProvider>
    </ErrorBoundary>
  )
}

export default App
