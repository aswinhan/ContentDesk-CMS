import { useMemo, useState } from 'react'
import { AlertTriangle, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react'
import { CharcoalFilterBar } from '@/design-system/primitives/CharcoalFilterBar'
import { PillButton } from '@/design-system/primitives/PillButton'
import { SkeletonShimmer } from '@/design-system/primitives/SkeletonShimmer'
import { cn } from '@/design-system/utils/cn'
import {
  useRbacUsers,
  type RbacUserRecord,
} from '@/features/admin/rbacMatrixApi'
import { UserScopeModal } from '@/features/admin/UserScopeModal'

type UserFilterId = 'all' | 'pending' | 'active' | 'deactivated'

export function UserAccessScopeTab() {
  const usersQuery = useRbacUsers()
  const [activeFilter, setActiveFilter] = useState<UserFilterId>('all')
  const [search, setSearch] = useState('')
  const [editingUser, setEditingUser] = useState<RbacUserRecord | null>(null)

  const users = usersQuery.data?.users ?? []
  const roles = usersQuery.data?.roles ?? []
  const projects = usersQuery.data?.projects ?? []
  const environments = usersQuery.data?.environments ?? []

  const counts = useMemo(() => {
    const pending = users.filter(
      (u) => u.status === 'Active' && (u.isNewSelfSignup || u.scopes.length === 0),
    ).length
    const active = users.filter(
      (u) => u.status === 'Active' && !u.isNewSelfSignup && u.scopes.length > 0,
    ).length
    const deactivated = users.filter((u) => u.status === 'Deactivated' || u.status === 'Locked').length
    return {
      all: users.length,
      pending,
      active,
      deactivated,
    }
  }, [users])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (activeFilter === 'pending') {
        if (!(u.status === 'Active' && (u.isNewSelfSignup || u.scopes.length === 0))) return false
      } else if (activeFilter === 'active') {
        if (!(u.status === 'Active' && !u.isNewSelfSignup && u.scopes.length > 0)) return false
      } else if (activeFilter === 'deactivated') {
        if (u.status !== 'Deactivated' && u.status !== 'Locked') return false
      }

      if (!q) return true
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.roleName.toLowerCase().includes(q)
      )
    })
  }, [users, activeFilter, search])

  const getAuditSummary = (user: RbacUserRecord): string => {
    if (user.restrictAuditAccess) return 'Restricted by Admin override'
    if (user.scopes.length === 0) return '0 logs visible'
    if (user.roleId === 'role-admin' && user.scopes.length >= projects.length) {
      return 'All Projects & Environments'
    }
    return user.scopes
      .map((s) => {
        const projName = projects.find((p) => p.id === s.projectId)?.name ?? s.projectId
        const envNames = s.environmentIds
          .map((eid) => environments.find((e) => e.id === eid)?.name ?? eid)
          .join(', ')
        return `${projName} (${envNames || 'none'})`
      })
      .join(' • ')
  }

  if (usersQuery.isLoading || !usersQuery.data) {
    return (
      <div className="flex flex-col gap-4">
        <SkeletonShimmer className="h-12 rounded-[16px]" />
        <SkeletonShimmer className="h-[460px] rounded-[20px]" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4" data-testid="users-scope-tab-panel">
      <CharcoalFilterBar
        layoutGroupId="rbac-users-filter"
        activeChipId={activeFilter}
        onChipChange={(id) => setActiveFilter(id as UserFilterId)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search @in.abb.com users..."
        chips={[
          { id: 'all', label: 'All Users', count: counts.all },
          { id: 'pending', label: 'Pending Promotion', count: counts.pending },
          { id: 'active', label: 'Active', count: counts.active },
          { id: 'deactivated', label: 'Deactivated', count: counts.deactivated },
        ]}
      />

      {/* Desktop Table */}
      <section className="hidden overflow-hidden rounded-[20px] border border-border-subtle bg-surface shadow-[var(--shadow-resting)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-wide text-text-secondary">
                <th className="px-5 py-3.5">Internal User</th>
                <th className="px-4 py-3.5">Role Template</th>
                <th className="px-4 py-3.5">Assigned Project / Env Scope</th>
                <th className="px-4 py-3.5">Audit Visibility</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredUsers.map((user) => {
                const isPending =
                  user.status === 'Active' && (user.isNewSelfSignup || user.scopes.length === 0)
                return (
                  <tr
                    key={user.id}
                    data-testid={`user-row-${user.id}`}
                    className="transition-colors hover:bg-surface-hover/50"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-[12.5px] font-bold text-text-primary">
                          {user.initials}
                        </div>
                        <div className="flex min-w-0 flex-col">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[13.5px] font-semibold text-text-primary">
                              {user.name}
                            </span>
                            {user.isNewSelfSignup && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-kpi-cream-bg px-2 py-0.5 text-[10.5px] font-semibold text-kpi-cream-text">
                                <Sparkles className="h-2.5 w-2.5" strokeWidth={1.75} />
                                New Self-Sign-Up
                              </span>
                            )}
                          </div>
                          <span className="truncate font-mono text-[12px] text-text-secondary">
                            {user.email}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface-subtle px-2.5 py-1 text-[12px] font-semibold text-text-primary">
                        {user.roleName}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {user.scopes.length === 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-kpi-peach-bg px-2.5 py-1 text-[11.5px] font-semibold text-kpi-peach-text">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                          No Projects Assigned
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {user.scopes.map((s) => {
                            const projName =
                              projects.find((p) => p.id === s.projectId)?.name ?? s.projectId
                            const envNames = s.environmentIds
                              .map((eid) => environments.find((e) => e.id === eid)?.name ?? eid)
                              .join(', ')
                            return (
                              <span
                                key={s.projectId}
                                className="inline-flex items-center gap-1 rounded-full bg-kpi-sky-bg px-2.5 py-0.5 font-mono text-[11.5px] font-medium text-kpi-sky-text"
                              >
                                {projName}: {envNames || 'none'}
                              </span>
                            )
                          })}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[12.5px] text-text-secondary">
                      {getAuditSummary(user)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold',
                          user.status === 'Active'
                            ? 'bg-kpi-mint-bg text-kpi-mint-text'
                            : user.status === 'Locked'
                              ? 'bg-kpi-peach-bg text-kpi-peach-text'
                              : 'bg-surface-hover text-text-muted',
                        )}
                      >
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            user.status === 'Active'
                              ? 'bg-status-published'
                              : user.status === 'Locked'
                                ? 'bg-status-review'
                                : 'bg-status-missing',
                          )}
                        />
                        {user.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <PillButton
                        variant={isPending ? 'primary' : 'secondary'}
                        size="sm"
                        leftIcon={
                          isPending ? (
                            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                          ) : (
                            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
                          )
                        }
                        onClick={() => setEditingUser(user)}
                        data-testid={`edit-scope-btn-${user.id}`}
                      >
                        {isPending ? 'Promote & Assign' : 'Edit Scope'}
                      </PillButton>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobile Cards */}
      <div className="flex flex-col gap-3 md:hidden">
        {filteredUsers.map((user) => {
          const isPending =
            user.status === 'Active' && (user.isNewSelfSignup || user.scopes.length === 0)
          return (
            <div
              key={user.id}
              className="flex flex-col gap-3 rounded-[16px] border border-border-subtle bg-surface p-4 shadow-[var(--shadow-resting)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-[12px] font-bold text-text-primary">
                    {user.initials}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[13.5px] font-semibold text-text-primary">
                      {user.name}
                    </span>
                    <span className="font-mono text-[11.5px] text-text-secondary">
                      {user.email}
                    </span>
                  </div>
                </div>
                <span className="rounded-full border border-border-subtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-text-primary">
                  {user.roleName}
                </span>
              </div>

              {user.scopes.length === 0 ? (
                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-kpi-peach-bg px-2.5 py-1 text-[11.5px] font-semibold text-kpi-peach-text">
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
                  No Projects Assigned
                </span>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {user.scopes.map((s) => (
                    <span
                      key={s.projectId}
                      className="rounded-full bg-kpi-sky-bg px-2.5 py-0.5 font-mono text-[11px] text-kpi-sky-text"
                    >
                      {projects.find((p) => p.id === s.projectId)?.name ?? s.projectId}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-border-subtle pt-2.5">
                <span className="text-[12px] font-semibold text-text-secondary">{user.status}</span>
                <PillButton
                  variant={isPending ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setEditingUser(user)}
                >
                  {isPending ? 'Promote & Assign' : 'Edit Scope'}
                </PillButton>
              </div>
            </div>
          )
        })}
      </div>

      <UserScopeModal
        open={Boolean(editingUser)}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null)
        }}
        user={editingUser}
        roles={roles}
        projects={projects}
        environments={environments}
      />
    </div>
  )
}
