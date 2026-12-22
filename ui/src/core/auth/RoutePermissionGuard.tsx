import type { ReactNode } from 'react'
import { ShieldAlert } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useAuth, usePermissions } from '@/core/auth/AuthProvider'
import { PillButton } from '@/design-system/primitives/PillButton'

interface RoutePermissionGuardProps {
  requiredPermissions: string[]
  checkProjectScope?: boolean
  children: ReactNode
}

export function RoutePermissionGuard({
  requiredPermissions,
  checkProjectScope = false,
  children,
}: RoutePermissionGuardProps) {
  const { user, isLoading, isAuthenticated } = useAuth()
  const { hasAnyPermission, hasProjectAccess, hasEnvironmentAccess } = usePermissions()
  const navigate = useNavigate()
  const params = useParams<{ projectId?: string; envId?: string }>()

  if (isLoading) {
    return null
  }

  if (!isAuthenticated || user === null) {
    return <Navigate to="/login" replace />
  }

  const hasPerm = requiredPermissions.length === 0 || hasAnyPermission(requiredPermissions)
  const hasProject =
    !checkProjectScope || !params.projectId || hasProjectAccess(params.projectId)
  const hasEnv =
    !checkProjectScope ||
    !params.projectId ||
    !params.envId ||
    hasEnvironmentAccess(params.projectId, params.envId)

  if (!hasPerm || !hasProject || !hasEnv) {
    return (
      <div
        data-testid="route-403-access-denied"
        className="mx-auto my-12 flex w-full max-w-[520px] flex-col items-center gap-4 rounded-[20px] border border-border-subtle bg-surface p-8 text-center shadow-[var(--shadow-resting)]"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-brand-soft text-brand-soft-text">
          <ShieldAlert className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[11px] font-semibold tracking-[0.06em] uppercase text-brand-soft-text">
            HTTP 403 • Forbidden
          </span>
          <h1 className="text-[20px] font-bold tracking-[-0.015em] text-text-primary">
            403 Access Denied
          </h1>
          <p className="text-[13.5px] leading-relaxed text-text-secondary">
            Your current role or assigned project scope does not permit access to this workspace
            section.
          </p>
        </div>
        <PillButton
          variant="primary"
          size="md"
          onClick={() => navigate('/')}
          data-testid="return-to-dashboard-btn"
        >
          Return to Dashboard
        </PillButton>
      </div>
    )
  }

  return <>{children}</>
}
