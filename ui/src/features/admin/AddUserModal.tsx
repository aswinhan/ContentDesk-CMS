import { useState } from 'react'
import { Check, Copy, KeyRound, UserPlus } from 'lucide-react'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton } from '@/design-system/primitives/PillButton'
import { RoundedModal } from '@/design-system/primitives/RoundedModal'
import {
  useCreateRbacUser,
  type RbacUsersResponse,
  type UserScopeEntry,
} from '@/features/admin/rbacMatrixApi'

interface AddUserModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  roles: RbacUsersResponse['roles']
  projects: RbacUsersResponse['projects']
  environments: RbacUsersResponse['environments']
}

export function AddUserModal({
  open,
  onOpenChange,
  roles,
  projects,
  environments,
}: AddUserModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const createUserMutation = useCreateRbacUser()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [roleId, setRoleId] = useState('role-editor')
  const [projectId, setProjectId] = useState<string>('proj-zelda')
  const [envId, setEnvId] = useState<string>('env-zelda-dev')
  const [createdTempPassword, setCreatedTempPassword] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const projectEnvs = environments.filter((e) => e.projectId === projectId)
  const canAccessProd = roleId === 'role-admin' || roleId === 'role-manager'

  const resetAndClose = () => {
    setName('')
    setEmail('')
    setRoleId('role-editor')
    setProjectId('proj-zelda')
    setEnvId('env-zelda-dev')
    setCreatedTempPassword(null)
    setCopied(false)
    onOpenChange(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = name.trim()
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanName || !cleanEmail.endsWith('@in.abb.com')) {
      pushToast({
        title: 'Invalid @in.abb.com email',
        description: 'Internal accounts must use an @in.abb.com corporate email address.',
        tone: 'error',
      })
      return
    }

    const scopes: UserScopeEntry[] =
      projectId && envId
        ? [
            {
              projectId,
              environmentIds: [envId],
              containerSelection: 'All Containers (6)',
              localeSelection: 'All Locales (12)',
            },
          ]
        : []

    try {
      const res = await createUserMutation.mutateAsync({
        name: cleanName,
        email: cleanEmail,
        roleId,
        scopes,
      })
      setCreatedTempPassword(res.tempPassword)
      pushToast({
        title: `Account created for ${res.user.name}`,
        description: 'One-time temporary password generated; forced change on first login.',
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Could not create user',
        description: err instanceof Error ? err.message : 'Check details and try again.',
        tone: 'error',
      })
    }
  }

  const handleCopy = async () => {
    if (!createdTempPassword) return
    try {
      await navigator.clipboard?.writeText(createdTempPassword)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(true)
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose()
        else onOpenChange(true)
      }}
      maxWidthClass="md:max-w-[560px]"
      title="Add Internal @in.abb.com User"
      subtitle="Provision a database-authenticated internal account with an initial Role Template, Project scope, and one-time password."
      icon={
        <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-brand-soft text-primary">
          <UserPlus className="h-5 w-5" strokeWidth={1.75} />
        </div>
      }
      footer={
        createdTempPassword ? (
          <PillButton variant="primary" onClick={resetAndClose}>
            Done
          </PillButton>
        ) : (
          <>
            <PillButton variant="secondary" onClick={resetAndClose}>
              Cancel
            </PillButton>
            <PillButton
              type="submit"
              form="add-user-form"
              variant="primary"
              loading={createUserMutation.isPending}
              disabled={!name.trim() || !email.trim()}
              data-testid="submit-add-user-btn"
            >
              Create User &amp; Generate Password
            </PillButton>
          </>
        )
      }
    >
      {createdTempPassword ? (
        <div
          data-testid="add-user-temp-password-card"
          className="flex flex-col gap-3 rounded-[16px] border border-primary/30 bg-surface-subtle p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-text-primary">
              <KeyRound className="h-4 w-4 text-primary" strokeWidth={1.75} />
              One-Time Temporary Password
            </span>
            <PillButton
              variant="secondary"
              size="sm"
              leftIcon={
                copied ? (
                  <Check className="h-3.5 w-3.5 text-status-published" strokeWidth={1.75} />
                ) : (
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                )
              }
              onClick={() => void handleCopy()}
            >
              {copied ? 'Copied' : 'Copy'}
            </PillButton>
          </div>
          <code className="rounded-[10px] border border-border-subtle bg-surface px-3 py-2.5 font-mono text-[14px] font-semibold text-text-primary">
            {createdTempPassword}
          </code>
          <p className="text-[12px] text-text-secondary">
            Share securely with <code className="font-mono">{email}</code>. Password change is
            enforced on first sign-in.
          </p>
        </div>
      ) : (
        <form id="add-user-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">Full Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ananya Sharma"
                aria-label="New user full name"
                className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">
                Corporate Email (@in.abb.com)
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ananya.sharma@in.abb.com"
                aria-label="New user email"
                className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[13px] text-text-primary focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-semibold text-text-primary">Role Template</span>
            <select
              aria-label="New user role template"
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">Initial Project</span>
              <select
                aria-label="Initial Project"
                value={projectId}
                onChange={(e) => {
                  const nextProj = e.target.value
                  setProjectId(nextProj)
                  const nextEnv = environments.find(
                    (ev) => ev.projectId === nextProj && (!ev.isActiveProduction || canAccessProd),
                  )
                  setEnvId(nextEnv?.id ?? '')
                }}
                className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary focus:border-primary focus:outline-none"
              >
                <option value="">None (0 Projects — Viewer)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">
                Initial Environment
              </span>
              <select
                aria-label="Initial Environment"
                value={envId}
                disabled={!projectId}
                onChange={(e) => setEnvId(e.target.value)}
                className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[13px] text-text-primary focus:border-primary focus:outline-none disabled:opacity-50"
              >
                {projectEnvs
                  .filter((ev) => !ev.isActiveProduction || canAccessProd)
                  .map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </form>
      )}
    </RoundedModal>
  )
}
