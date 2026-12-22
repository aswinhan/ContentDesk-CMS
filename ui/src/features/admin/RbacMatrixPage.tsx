import { useState, type ReactNode } from 'react'
import {
  Code2,
  Download,
  Eye,
  FileCheck2,
  KeyRound,
  Lock,
  PencilLine,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate, useSearchParams } from 'react-router'
import { RequirePermission } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { EmptyStateCard } from '@/design-system/primitives/EmptyStateCard'
import { PastelKpiCard } from '@/design-system/primitives/PastelKpiCard'
import { PillButton } from '@/design-system/primitives/PillButton'
import { SkeletonShimmer } from '@/design-system/primitives/SkeletonShimmer'
import { SlidingTabs } from '@/design-system/primitives/SlidingTabs'
import { SpringSwitch } from '@/design-system/primitives/SpringSwitch'
import { cn } from '@/design-system/utils/cn'
import { AddUserModal } from '@/features/admin/AddUserModal'
import {
  isPermissionLockedForRole,
  PERMISSION_GROUPS,
  useRbacMatrix,
  useRbacUsers,
  useToggleRolePermission,
  type RbacRoleRecord,
} from '@/features/admin/rbacMatrixApi'
import { UserAccessScopeTab } from '@/features/admin/UserAccessScopeTab'

type RbacTab = 'roles' | 'users'

function getRoleIcon(roleId: string): ReactNode {
  switch (roleId) {
    case 'role-admin':
      return <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />
    case 'role-manager':
      return <Rocket className="h-[18px] w-[18px]" strokeWidth={1.75} />
    case 'role-editor':
      return <PencilLine className="h-[18px] w-[18px]" strokeWidth={1.75} />
    case 'role-reviewer':
      return <FileCheck2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
    case 'role-dev':
      return <Code2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
    default:
      return <Eye className="h-[18px] w-[18px]" strokeWidth={1.75} />
  }
}

function getRoleSquircleClass(tone: RbacRoleRecord['tone'], isSelected: boolean): string {
  if (isSelected) {
    return 'bg-primary text-on-primary'
  }
  switch (tone) {
    case 'red':
      return 'bg-brand-soft text-brand-soft-text'
    case 'sky':
      return 'bg-kpi-sky-bg text-kpi-sky-text'
    case 'mint':
      return 'bg-kpi-mint-bg text-kpi-mint-text'
    case 'primary':
      return 'bg-brand-soft text-brand-soft-text'
    case 'cream':
      return 'bg-kpi-cream-bg text-kpi-cream-text'
    default:
      return 'bg-surface-hover text-text-secondary'
  }
}

function RbacMatrixContent() {
  const [searchParams, setSearchParams] = useSearchParams()
  const pushToast = useUiShellStore((s) => s.pushToast)

  const tabParam = searchParams.get('tab')
  const activeTab: RbacTab = tabParam === 'users' ? 'users' : 'roles'

  const [selectedRoleId, setSelectedRoleId] = useState<string>('role-reviewer')
  const [addUserModalOpen, setAddUserModalOpen] = useState(false)

  const matrixQuery = useRbacMatrix()
  const usersMetaQuery = useRbacUsers()
  const togglePermissionMutation = useToggleRolePermission()

  const handleTabChange = (nextTab: string) => {
    const resolved: RbacTab = nextTab === 'users' ? 'users' : 'roles'
    setSearchParams({ tab: resolved }, { replace: true })
  }

  const handleExportMatrix = () => {
    if (!matrixQuery.data) return
    const payload = {
      exportedAt: new Date().toISOString(),
      totalPermissions: matrixQuery.data.totalPermissionsCount,
      roles: matrixQuery.data.roles.map((r) => ({
        id: r.id,
        name: r.name,
        userCount: r.userCount,
        grantedCount: r.grantedKeys.length,
        grantedKeys: r.grantedKeys,
      })),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `contentdesk-rbac-matrix-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)

    pushToast({
      title: 'RBAC Matrix exported',
      description: 'Downloaded 6 roles × 22 permissions JSON summary.',
      tone: 'success',
    })
  }

  const handleTogglePermission = async (
    role: RbacRoleRecord,
    permissionKey: string,
    enabled: boolean,
  ) => {
    try {
      const res = await togglePermissionMutation.mutateAsync({
        roleId: role.id,
        permissionKey,
        enabled,
      })
      pushToast({
        title: 'Saved',
        description: `${role.name} • ${permissionKey} ${enabled ? 'granted' : 'revoked'} (${res.auditHash.slice(0, 14)})`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Permission update failed',
        description:
          err instanceof Error ? err.message : 'Unable to update permission. Rolled back.',
        tone: 'error',
      })
    }
  }

  const handleOpenAddUser = () => {
    handleTabChange('users')
    setAddUserModalOpen(true)
  }

  if (matrixQuery.isLoading || !matrixQuery.data) {
    return (
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-10">
        <div className="flex flex-col gap-2">
          <SkeletonShimmer className="h-8 w-80 rounded-[12px]" />
          <SkeletonShimmer className="h-4 w-[480px] rounded-[8px]" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[34fr_66fr]">
          <SkeletonShimmer className="h-[540px] rounded-[20px]" />
          <SkeletonShimmer className="h-[540px] rounded-[20px]" />
        </div>
      </div>
    )
  }

  const { totalInternalAccounts, pendingPromotionCount, totalPermissionsCount, roles } =
    matrixQuery.data
  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0]

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-14"
    >
      {/* Page Header & Actions */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex max-w-3xl flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[26px] font-bold tracking-tight text-text-primary">
                Users &amp; Role-Based Access Control
              </h1>
              <span
                data-testid="live-enforcement-pill"
                className="inline-flex h-7 items-center gap-2 rounded-full bg-kpi-mint-bg px-3 text-[12px] font-semibold text-kpi-mint-text"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-status-published" />
                Live Enforcement
              </span>
            </div>
            <p className="text-[14px] text-text-secondary">
              Layer 1 defines WHAT actions each role can perform; Layer 2 scopes WHERE each user can act (Project → Environment → Container → Locale).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PillButton
              variant="secondary"
              size="md"
              leftIcon={<Download className="h-4 w-4" strokeWidth={1.75} />}
              onClick={handleExportMatrix}
              data-testid="export-rbac-matrix-btn"
            >
              Export RBAC Matrix
            </PillButton>
            <PillButton
              variant="primary"
              size="md"
              leftIcon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={handleOpenAddUser}
              data-testid="add-user-btn"
            >
              + Add User
            </PillButton>
          </div>
        </div>

        <SlidingTabs
          layoutId="rbac-tabs"
          value={activeTab}
          onValueChange={handleTabChange}
          items={[
            { id: 'roles', label: `1. Role Permission Matrix (${roles.length} Roles)` },
            { id: 'users', label: `2. User Access & Scope (${totalInternalAccounts} Users)` },
          ]}
        />
      </section>

      {/* 4-Column Pastel KPI Strip */}
      <section
        aria-label="RBAC Overview Metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <PastelKpiCard
          slot="sky"
          label="Internal Accounts"
          value={totalInternalAccounts}
          subtitle={`100% @in.abb.com • ${pendingPromotionCount} pending promotion`}
          icon={<Users className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="mint"
          label="Defined RBAC Roles"
          value={roles.length}
          subtitle="Admin, Manager, Editor, Reviewer, Dev, Viewer"
          icon={<ShieldCheck className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="cream"
          label="Permission Grants"
          value={totalPermissionsCount}
          subtitle="4 functional groups • live enforcement"
          icon={<KeyRound className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="peach"
          label="Production Publish Gate"
          value="2 Roles"
          subtitle="Strictly Admin & Manager"
          icon={<Rocket className="h-5 w-5" strokeWidth={1.75} />}
        />
      </section>

      {/* Tab 1: Role Permission Matrix */}
      {activeTab === 'roles' && selectedRole && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[34fr_66fr]">
          {/* Left Pane: 6 Selectable 14px Role Tiles */}
          <section
            aria-label="Role Directory"
            className="flex flex-col gap-3 rounded-[20px] border border-border-subtle bg-surface p-5 shadow-[var(--shadow-resting)]"
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[11.5px] font-semibold uppercase tracking-wide text-text-secondary">
                Role Directory ({roles.length})
              </span>
              <span className="text-[12px] text-text-muted">Select to configure</span>
            </div>

            <div className="flex flex-col gap-2.5" role="listbox" aria-label="RBAC Roles">
              {roles.map((role) => {
                const isSelected = role.id === selectedRole.id
                return (
                  <button
                    key={role.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`role-tile-${role.id}`}
                    onClick={() => setSelectedRoleId(role.id)}
                    className={cn(
                      'flex w-full cursor-pointer items-start gap-3 rounded-[14px] border p-3.5 text-left transition-all duration-150 ease-[var(--ease-tactile-snap)]',
                      isSelected
                        ? 'border-[1.5px] border-primary bg-brand-soft'
                        : 'border-transparent bg-surface-subtle hover:bg-surface-hover',
                    )}
                  >
                    <div
                      className={cn(
                        'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]',
                        getRoleSquircleClass(role.tone, isSelected),
                      )}
                    >
                      {getRoleIcon(role.id)}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[14.5px] font-semibold text-text-primary">
                          {role.name}
                        </span>
                        <span
                          className={cn(
                            'tabular-nums shrink-0 text-[11.5px] font-semibold',
                            isSelected ? 'text-brand-soft-text' : 'text-text-secondary',
                          )}
                        >
                          {role.grantedKeys.length}/{totalPermissionsCount} • {role.userCount} users
                        </span>
                      </div>
                      <span className="text-[12.5px] leading-snug text-text-secondary">
                        {role.description}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Right Pane: Live Permission Matrix */}
          <section
            aria-labelledby="matrix-role-title"
            className="rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedRole.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-6"
              >
                {/* Role Matrix Header */}
                <div className="flex flex-col gap-1 border-b border-border-subtle pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2
                        id="matrix-role-title"
                        className="text-[18px] font-semibold text-text-primary"
                      >
                        {selectedRole.name}
                      </h2>
                      <span
                        data-testid="active-grants-pill"
                        className="tabular-nums inline-flex h-7 items-center rounded-full bg-kpi-sky-bg px-3 text-[12px] font-semibold text-kpi-sky-text"
                      >
                        {selectedRole.grantedKeys.length} of {totalPermissionsCount} Active
                      </span>
                    </div>
                    <span className="tabular-nums text-[12.5px] font-semibold text-text-secondary">
                      {selectedRole.userCount} Assigned Users
                    </span>
                  </div>
                  <p className="text-[13px] text-text-secondary">
                    Toggle changes apply immediately and record a tamper-evident SHA-256 entry to the Activity Audit Trail.
                  </p>
                </div>

                {/* 4 Grouped Permission Sections */}
                <div className="flex flex-col gap-6">
                  {PERMISSION_GROUPS.map((group) => (
                    <div key={group.id} className="flex flex-col gap-2.5">
                      <span className="text-[11.5px] font-semibold uppercase tracking-wide text-text-secondary">
                        {group.title}
                      </span>
                      <div className="flex flex-col gap-2">
                        {group.items.map((perm) => {
                          const isGranted = selectedRole.grantedKeys.includes(perm.key)
                          const lockState = isPermissionLockedForRole(perm, selectedRole.id)
                          const isProdGate = perm.lockPolicy === 'admin_manager_only'

                          return (
                            <div
                              key={perm.key}
                              data-testid={`perm-row-${perm.key}`}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-surface-subtle px-4 py-3"
                            >
                              <span
                                className={cn(
                                  'text-[13.5px] font-medium',
                                  lockState.locked ? 'text-text-secondary' : 'text-text-primary',
                                )}
                              >
                                {perm.label}
                              </span>

                              <div className="flex items-center gap-3">
                                {lockState.locked && lockState.badgeLabel && (
                                  <span
                                    className={cn(
                                      'inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-semibold',
                                      isProdGate
                                        ? 'bg-brand-soft text-brand-soft-text'
                                        : 'bg-surface-hover text-text-secondary',
                                    )}
                                  >
                                    <Lock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                                    {lockState.badgeLabel}
                                  </span>
                                )}
                                <SpringSwitch
                                  checked={isGranted}
                                  disabled={lockState.locked}
                                  aria-label={perm.label}
                                  onCheckedChange={(checked) =>
                                    void handleTogglePermission(selectedRole, perm.key, checked)
                                  }
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </section>
        </div>
      )}

      {/* Tab 2: User Access & Scope (28 Users) */}
      {activeTab === 'users' && <UserAccessScopeTab />}

      <AddUserModal
        open={addUserModalOpen}
        onOpenChange={setAddUserModalOpen}
        roles={usersMetaQuery.data?.roles ?? roles.map((r) => ({ id: r.id, name: r.name }))}
        projects={usersMetaQuery.data?.projects ?? []}
        environments={usersMetaQuery.data?.environments ?? []}
      />
    </motion.div>
  )
}

export function RbacMatrixPage() {
  const navigate = useNavigate()

  return (
    <RequirePermission
      permission="Admin.Access"
      fallback={
        <div className="mx-auto max-w-[680px] py-10" data-testid="rbac-access-restricted">
          <EmptyStateCard
            icon={<ShieldAlert className="h-6 w-6 text-primary" strokeWidth={1.75} />}
            title="Access Restricted"
            description="Users & RBAC Role Matrix is restricted to platform Administrators (Admin.Access)."
            ctaLabel="Return to Dashboard"
            onCtaClick={() => navigate('/')}
          />
        </div>
      }
    >
      <RbacMatrixContent />
    </RequirePermission>
  )
}
