import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '@/core/auth/AuthProvider'

interface RequireAuthProps {
  children: ReactNode
}

export function RequireAuth({ children }: RequireAuthProps) {
  const { user, isLoading, isAuthenticated } = useAuth()

  if (isLoading) {
    return null
  }

  if (!isAuthenticated || user === null) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}
