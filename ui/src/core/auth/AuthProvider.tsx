import { QueryClientContext } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { z } from 'zod'
import { apiRequest, registerUnauthorizedHandler, setInMemoryToken } from '@/core/api/httpClient'
import { useUiShellStore } from '@/core/stores/useUiShellStore'

export const userScopeSchema = z.object({
  projectId: z.string(),
  environmentIds: z.array(z.string()),
})

export const authUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  initials: z.string(),
  roleId: z.string(),
  roleName: z.string(),
  mustChangePassword: z.boolean().optional(),
  permissions: z.array(z.string()),
  scopes: z.array(userScopeSchema),
})

export type AuthUser = z.infer<typeof authUserSchema>

const authResponseSchema = z.object({
  accessToken: z.string(),
  user: authUserSchema,
})

interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<AuthUser>
  signUp: (fullName: string, email: string, password: string) => Promise<AuthUser>
  changePassword: (currentTempPassword: string, newPassword: string) => Promise<AuthUser>
  signOut: () => Promise<void>
  switchMockPersona: (email: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const PERSISTED_AUTH_KEYS = [
  'contentdesk-auth',
  'contentdesk-session',
  'contentdesk-token',
  'accessToken',
  'refreshToken',
]

function clearPersistedAuthStorage(): void {
  if (typeof window === 'undefined') return
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      for (const key of PERSISTED_AUTH_KEYS) {
        storage.removeItem(key)
      }
    } catch {
      // Ignore storage access errors
    }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const queryClient = useContext(QueryClientContext)

  const syncScopeToUser = useCallback(
    (nextUser: AuthUser) => {
      const firstScope = nextUser.scopes[0]
      if (firstScope) {
        const firstEnv = firstScope.environmentIds[0] ?? ''
        setActiveScope(firstScope.projectId, firstEnv)
      }
    },
    [setActiveScope],
  )

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null)
    })

    let cancelled = false
    async function bootstrapSession() {
      try {
        const data = await apiRequest('/auth/me', {
          schema: authUserSchema,
          skipAuthRetry: true,
        })
        if (!cancelled) {
          setUser(data)
          syncScopeToUser(data)
        }
      } catch {
        // Not signed in yet; in dev mock mode, auto-restore default Admin session if wanted or stay unauthenticated
        if (!cancelled) {
          setUser(null)
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void bootstrapSession()
    return () => {
      cancelled = true
    }
  }, [syncScopeToUser])

  const signIn = useCallback(
    async (email: string, password: string, rememberMe = true): Promise<AuthUser> => {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password, rememberMe },
        schema: authResponseSchema,
        skipAuthRetry: true,
      })
      setInMemoryToken(res.accessToken)
      queryClient?.clear()
      setUser(res.user)
      syncScopeToUser(res.user)
      return res.user
    },
    [queryClient, syncScopeToUser],
  )

  const signUp = useCallback(
    async (fullName: string, email: string, password: string): Promise<AuthUser> => {
      const res = await apiRequest('/auth/signup', {
        method: 'POST',
        body: { fullName, email, password },
        schema: authResponseSchema,
        skipAuthRetry: true,
      })
      setInMemoryToken(res.accessToken)
      queryClient?.clear()
      setUser(res.user)
      syncScopeToUser(res.user)
      return res.user
    },
    [queryClient, syncScopeToUser],
  )

  const changePassword = useCallback(
    async (currentTempPassword: string, newPassword: string): Promise<AuthUser> => {
      const res = await apiRequest('/auth/change-password', {
        method: 'POST',
        body: { currentTempPassword, newPassword },
        schema: authResponseSchema,
        skipAuthRetry: true,
      })
      setInMemoryToken(res.accessToken)
      queryClient?.clear()
      setUser(res.user)
      syncScopeToUser(res.user)
      return res.user
    },
    [queryClient, syncScopeToUser],
  )

  const signOut = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRetry: true })
    } catch {
      // Ignore logout network error
    }
    setInMemoryToken(null)
    clearPersistedAuthStorage()
    setActiveScope('', '')
    queryClient?.clear()
    setUser(null)
  }, [queryClient, setActiveScope])

  const switchMockPersona = useCallback(
    async (email: string) => {
      const res = await apiRequest('/auth/dev-persona', {
        method: 'POST',
        body: { email },
        schema: authResponseSchema,
        skipAuthRetry: true,
      })
      setInMemoryToken(res.accessToken)
      queryClient?.clear()
      setUser(res.user)
      syncScopeToUser(res.user)
    },
    [queryClient, syncScopeToUser],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      signIn,
      signUp,
      changePassword,
      signOut,
      switchMockPersona,
    }),
    [user, isLoading, signIn, signUp, changePassword, signOut, switchMockPersona],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return ctx
}

export function usePermissions() {
  const { user } = useAuth()
  const perms = useMemo(() => new Set(user?.permissions ?? []), [user?.permissions])

  const hasPermission = useCallback((permission: string) => perms.has(permission), [perms])
  const hasAnyPermission = useCallback(
    (required: string[]) => required.some((p) => perms.has(p)),
    [perms],
  )
  const hasProjectAccess = useCallback(
    (projectId: string) =>
      Boolean(user?.scopes.some((s) => s.projectId === projectId)),
    [user?.scopes],
  )
  const hasEnvironmentAccess = useCallback(
    (projectId: string, environmentId: string) =>
      Boolean(
        user?.scopes.some(
          (s) => s.projectId === projectId && s.environmentIds.includes(environmentId),
        ),
      ),
    [user?.scopes],
  )

  return {
    permissions: perms,
    hasPermission,
    hasAnyPermission,
    hasProjectAccess,
    hasEnvironmentAccess,
  }
}

export function RequirePermission({
  permission,
  fallback = null,
  children,
}: {
  permission: string
  fallback?: ReactNode
  children: ReactNode
}) {
  const { hasPermission } = usePermissions()
  if (!hasPermission(permission)) return <>{fallback}</>
  return <>{children}</>
}

export function RequireScope({
  projectId,
  environmentId,
  fallback = null,
  children,
}: {
  projectId: string
  environmentId?: string
  fallback?: ReactNode
  children: ReactNode
}) {
  const { hasProjectAccess, hasEnvironmentAccess } = usePermissions()
  const allowed = environmentId
    ? hasEnvironmentAccess(projectId, environmentId)
    : hasProjectAccess(projectId)
  if (!allowed) return <>{fallback}</>
  return <>{children}</>
}

export function useIsActiveProduction(isActiveProductionEnv: boolean) {
  const { user } = useAuth()
  const canHotfix = useMemo(() => {
    if (!user) return false
    return (
      user.roleName === 'Admin' ||
      user.roleName === 'Manager' ||
      user.permissions.includes('env.hotfix_prod')
    )
  }, [user])

  return {
    isActiveProduction: isActiveProductionEnv,
    canHotfix,
    requiresHotfixReason: isActiveProductionEnv && canHotfix,
  }
}
