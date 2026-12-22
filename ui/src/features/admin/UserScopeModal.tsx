import { useMemo, useState } from 'react'
import { Check, Copy, KeyRound, Lock, Plus, Shield, ShieldAlert, X } from 'lucide-react'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton } from '@/design-system/primitives/PillButton'
import { RoundedModal } from '@/design-system/primitives/RoundedModal'
import { SpringSwitch } from '@/design-system/primitives/SpringSwitch'
import { cn } from '@/design-system/utils/cn'
import {
  useGenerateTempPassword,
  useUpdateUserScope,
  type RbacUserRecord,
  type RbacUsersResponse,
  type UserScopeEntry,
} from '@/features/admin/rbacMatrixApi'

interface UserScopeModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: RbacUserRecord | null
  roles: RbacUsersResponse['roles']
  projects: RbacUsersResponse['projects']
  environments: RbacUsersResponse['environments']
}

const CONTAINER_OPTIONS = ['All Containers (6)', 'Core Subset (3)', 'Drive & HMI Only (2)']
const LOCALE_OPTIONS = ['All Locales (12)', 'de-DE, fr-FR', 'de-DE, fr-FR, es-ES', 'ja-JP, zh-CN']

export function UserScopeModal({
  open,
  onOpenChange,
  user,
  roles,
  projects,
  environments,
}: UserScopeModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const updateScopeMutation = useUpdateUserScope()
  const tempPasswordMutation = useGenerateTempPassword()

  const [roleId, setRoleId] = useState('role-viewer')
  const [status, setStatus] = useState<'Active' | 'Locked' | 'Deactivated'>('Active')
  const [scopes, setScopes] = useState<UserScopeEntry[]>([])
  const [restrictAuditAccess, setRestrictAuditAccess] = useState(false)
  const [blockSoftDeleteOverride, setBlockSoftDeleteOverride] = useState(true)
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null)
  const [copiedPwd, setCopiedPwd] = useState(false)
  const [lastSyncKey, setLastSyncKey] = useState('')

  const syncKey = open && user ? `${user.id}:${user.roleId}:${user.status}` : ''
  if (syncKey && syncKey !== lastSyncKey && user) {
    setLastSyncKey(syncKey)
    setRoleId(user.roleId)
    setStatus(user.status)
    setScopes(structuredClone(user.scopes))
    setRestrictAuditAccess(user.restrictAuditAccess)
    setBlockSoftDeleteOverride(user.blockSoftDeleteOverride)
    setGeneratedPassword(null)
    setCopiedPwd(false)
  }

  const canAccessActiveProd = roleId === 'role-admin' || roleId === 'role-manager'

  const assignedProjectIds = useMemo(() => new Set(scopes.map((s) => s.projectId)), [scopes])
  const availableNextProject = projects.find((p) => !assignedProjectIds.has(p.id))

  if (!user) return null

  const handleToggleEnv = (projectId: string, envId: string, isActiveProd: boolean) => {
    if (isActiveProd && !canAccessActiveProd) return
    setScopes((prev) =>
      prev.map((entry) => {
        if (entry.projectId !== projectId) return entry
        const exists = entry.environmentIds.includes(envId)
        return {
          ...entry,
          environmentIds: exists
            ? entry.environmentIds.filter((id) => id !== envId)
            : [...entry.environmentIds, envId],
        }
      }),
    )
  }

  const handleAddProjectScope = () => {
    if (!availableNextProject) return
    const projectEnvs = environments.filter((e) => e.projectId === availableNextProject.id)
    const defaultEnv = projectEnvs.find((e) => !e.isActiveProduction) ?? projectEnvs[0]
    setScopes((prev) => [
      ...prev,
      {
        projectId: availableNextProject.id,
        environmentIds: defaultEnv ? [defaultEnv.id] : [],
        containerSelection: 'All Containers (6)',
        localeSelection: 'All Locales (12)',
      },
    ])
  }

  const handleRemoveProjectScope = (projectId: string) => {
    setScopes((prev) => prev.filter((s) => s.projectId !== projectId))
  }

  const handleGenerateTempPassword = async () => {
    try {
      const res = await tempPasswordMutation.mutateAsync(user.id)
      setGeneratedPassword(res.tempPassword)
      setCopiedPwd(false)
      pushToast({
        title: 'One-time temp password generated',
        description: `Active sessions revoked for ${user.email}.`,
        tone: 'warning',
      })
    } catch (err) {
      pushToast({
        title: 'Password reset failed',
        description: err instanceof Error ? err.message : 'Unable to generate password.',
        tone: 'error',
      })
    }
  }

  const handleCopyTempPassword = async () => {
    if (!generatedPassword) return
    try {
      await navigator.clipboard?.writeText(generatedPassword)
      setCopiedPwd(true)
      setTimeout(() => setCopiedPwd(false), 1800)
    } catch {
      setCopiedPwd(true)
    }
  }

  const handleSave = async () => {
    try {
      const sanitizedScopes = scopes.map((s) => ({
        ...s,
        environmentIds: canAccessActiveProd
          ? s.environmentIds
          : s.environmentIds.filter((envId) => {
              const env = environments.find((e) => e.id === envId)
              return !env?.isActiveProduction
            }),
      }))
      const res = await updateScopeMutation.mutateAsync({
        userId: user.id,
        roleId,
        status,
        restrictAuditAccess,
        blockSoftDeleteOverride,
        scopes: sanitizedScopes,
      })
      pushToast({
        title: 'User scope saved',
        description: `${res.user.name} (${res.user.roleName} • ${res.user.status}) updated.`,
        tone: 'success',
      })
      onOpenChange(false)
    } catch (err) {
      pushToast({
        title: 'Failed to save user scope',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={onOpenChange}
      maxWidthClass="md:max-w-[680px]"
      title={`Configure Access: ${user.name}`}
      subtitle={user.email}
      icon={
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-soft-text">
          {user.initials}
        </div>
      }
      footer={
        <>
          <PillButton variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            loading={updateScopeMutation.isPending}
            onClick={() => void handleSave()}
            data-testid="save-user-scope-btn"
          >
            Save User Scope
          </PillButton>
        </>
      }
    >
      <div className="flex max-h-[66vh] flex-col gap-5 overflow-y-auto pr-1">
        {/* Top 2-col controls: Role Template & Account Status */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-semibold text-text-primary">
              Assigned Role Template
            </span>
            <select
              aria-label="Assigned Role Template"
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary focus:border-primary focus:outline-none"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-semibold text-text-primary">
              Account Status (Audit Preserved)
            </span>
            <div
              role="group"
              aria-label="Account Status"
              className="grid h-11 grid-cols-3 gap-1 rounded-[12px] border border-border-subtle bg-surface-subtle p-1"
            >
              {(['Active', 'Locked', 'Deactivated'] as const).map((opt) => {
                const active = status === opt
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatus(opt)}
                    className={cn(
                      'cursor-pointer rounded-[9px] text-[12.5px] font-semibold transition-all duration-150',
                      active
                        ? opt === 'Deactivated'
                          ? 'bg-brand-soft text-brand-soft-text shadow-xs'
                          : opt === 'Locked'
                            ? 'bg-kpi-peach-bg text-kpi-peach-text shadow-xs'
                            : 'bg-chip-active-bg text-chip-active-text shadow-xs'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {opt}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Section 2: Granular Access Scope (WHERE) */}
        <div className="flex flex-col gap-3">
          <span className="text-[12.5px] font-semibold text-text-primary">
            Granular Access Scope (WHERE this user can access &amp; view Audit Logs)
          </span>

          <div className="flex items-start gap-2.5 rounded-[14px] bg-kpi-sky-bg p-3.5 text-kpi-sky-text">
            <Shield className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <p className="text-[12.5px] leading-snug">
              <strong className="font-semibold">Strict Isolation Rule:</strong> {user.name} can
              ONLY view data, exports, and Activity Audit logs for the Projects and Environments
              granted below. Unassigned projects remain completely hidden.
            </p>
          </div>

          {scopes.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-[14px] border border-border-subtle bg-kpi-cream-bg p-3.5 text-[13px] font-medium text-kpi-cream-text">
              <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              No Projects Assigned — user has zero project visibility until a scope is granted.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {scopes.map((scope) => {
                const project = projects.find((p) => p.id === scope.projectId)
                const projectEnvs = environments.filter((e) => e.projectId === scope.projectId)
                const selectedEnvNames = projectEnvs
                  .filter((e) => scope.environmentIds.includes(e.id))
                  .map((e) => e.name)

                return (
                  <div
                    key={scope.projectId}
                    data-testid={`scope-card-${scope.projectId}`}
                    className="flex flex-col gap-3 rounded-[16px] border border-border-subtle bg-surface p-4 shadow-[var(--shadow-resting)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                        <select
                          aria-label={`Project for scope ${project?.name ?? scope.projectId}`}
                          value={scope.projectId}
                          onChange={(e) => {
                            const nextProjId = e.target.value
                            const nextEnvs = environments.filter((ev) => ev.projectId === nextProjId)
                            const firstSafe = nextEnvs.find((ev) => !ev.isActiveProduction)
                            setScopes((prev) =>
                              prev.map((item) =>
                                item.projectId === scope.projectId
                                  ? {
                                      ...item,
                                      projectId: nextProjId,
                                      environmentIds: firstSafe ? [firstSafe.id] : [],
                                    }
                                  : item,
                              ),
                            )
                          }}
                          className="rounded-[10px] border border-border-subtle bg-surface-subtle px-2.5 py-1 text-[14px] font-semibold text-text-primary focus:border-primary focus:outline-none"
                        >
                          {projects
                            .filter((p) => p.id === scope.projectId || !assignedProjectIds.has(p.id))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                Project: {p.name}
                              </option>
                            ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveProjectScope(scope.projectId)}
                        aria-label={`Remove ${project?.name ?? scope.projectId} scope`}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover"
                      >
                        <X className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
                        Allowed Environments
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {projectEnvs.map((env) => {
                          const isSelected = scope.environmentIds.includes(env.id)
                          const isBlocked = env.isActiveProduction && !canAccessActiveProd
                          return (
                            <button
                              key={env.id}
                              type="button"
                              disabled={isBlocked}
                              aria-pressed={isSelected}
                              data-testid={`env-pill-${env.id}`}
                              onClick={() =>
                                handleToggleEnv(scope.projectId, env.id, env.isActiveProduction)
                              }
                              className={cn(
                                'inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-mono text-[12px] font-semibold transition-all duration-150',
                                isBlocked
                                  ? 'cursor-not-allowed border border-border-subtle bg-surface-subtle text-text-muted opacity-60'
                                  : isSelected
                                    ? 'cursor-pointer bg-chip-active-bg text-chip-active-text'
                                    : 'cursor-pointer border border-border-subtle bg-surface-subtle text-text-secondary hover:bg-surface-hover',
                              )}
                            >
                              {isBlocked && <Lock className="h-3 w-3" strokeWidth={1.75} />}
                              <span>
                                {env.name}
                                {isSelected && !isBlocked ? ' ✓' : ''}
                                {env.isActiveProduction ? ' (Active Prod)' : ''}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <select
                        aria-label={`Containers for ${project?.name ?? scope.projectId}`}
                        value={scope.containerSelection}
                        onChange={(e) =>
                          setScopes((prev) =>
                            prev.map((item) =>
                              item.projectId === scope.projectId
                                ? { ...item, containerSelection: e.target.value }
                                : item,
                            ),
                          )
                        }
                        className="h-9 rounded-[10px] border border-border-subtle bg-surface-subtle px-2.5 text-[12.5px] text-text-primary focus:border-primary focus:outline-none"
                      >
                        {CONTAINER_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            Containers: {opt}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label={`Locales for ${project?.name ?? scope.projectId}`}
                        value={scope.localeSelection}
                        onChange={(e) =>
                          setScopes((prev) =>
                            prev.map((item) =>
                              item.projectId === scope.projectId
                                ? { ...item, localeSelection: e.target.value }
                                : item,
                            ),
                          )
                        }
                        className="h-9 rounded-[10px] border border-border-subtle bg-surface-subtle px-2.5 text-[12.5px] text-text-primary focus:border-primary focus:outline-none"
                      >
                        {LOCALE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            Locales: {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <span className="text-[12px] text-text-secondary">
                      Audit Log Access: Sees ONLY{' '}
                      <code className="font-mono font-semibold text-text-primary">
                        {project?.name ?? scope.projectId} &gt;{' '}
                        {selectedEnvNames.length > 0 ? selectedEnvNames.join(', ') : 'none'}
                      </code>{' '}
                      logs
                    </span>
                  </div>
                )
              })}
            </div>
          )}

          {availableNextProject && (
            <div>
              <PillButton
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={handleAddProjectScope}
                data-testid="grant-another-project-btn"
              >
                + Grant Another Project Scope
              </PillButton>
            </div>
          )}
        </div>

        {/* Section 3: Per-User Overrides & Admin Password Reset */}
        <div className="flex flex-col gap-3 rounded-[14px] border border-border-subtle bg-surface-subtle p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
            Per-User Permission Override &amp; Admin Password Reset
          </span>

          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-text-primary">
                  Restrict Activity Audit Access
                </span>
                <SpringSwitch
                  checked={restrictAuditAccess}
                  onCheckedChange={setRestrictAuditAccess}
                  aria-label="Restrict Activity Audit Access"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-text-primary">
                  Block Soft-Delete Override
                </span>
                <SpringSwitch
                  checked={blockSoftDeleteOverride}
                  onCheckedChange={setBlockSoftDeleteOverride}
                  aria-label="Block Soft-Delete Override"
                />
              </div>
            </div>

            <div className="flex flex-col items-start gap-1.5 md:items-end">
              <PillButton
                variant="secondary"
                size="md"
                leftIcon={<KeyRound className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                loading={tempPasswordMutation.isPending}
                onClick={() => void handleGenerateTempPassword()}
                data-testid="generate-temp-password-btn"
              >
                Generate One-Time Temp Password
              </PillButton>
              <span className="text-[12px] text-text-secondary md:text-right">
                Admin-assisted reset — forces password change on next login
              </span>
            </div>
          </div>

          {generatedPassword && (
            <div
              data-testid="temp-password-reveal-card"
              className="mt-1 flex flex-col gap-2 rounded-[14px] border border-primary/30 bg-surface-elevated p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-brand-soft-text">
                  One-Time Temporary Password (Shown Once)
                </span>
                <PillButton
                  variant="secondary"
                  size="sm"
                  leftIcon={
                    copiedPwd ? (
                      <Check className="h-3.5 w-3.5 text-status-published" strokeWidth={1.75} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )
                  }
                  onClick={() => void handleCopyTempPassword()}
                >
                  {copiedPwd ? 'Copied' : 'Copy'}
                </PillButton>
              </div>
              <code className="rounded-[10px] bg-surface-subtle px-3 py-2 font-mono text-[13.5px] font-semibold text-text-primary">
                {generatedPassword}
              </code>
              <span className="text-[11.5px] text-text-secondary">
                Forces password change on next login &amp; revokes active sessions.
              </span>
            </div>
          )}
        </div>
      </div>
    </RoundedModal>
  )
}
