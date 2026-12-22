import * as Popover from '@radix-ui/react-popover'
import { LogOut, Users } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useAuth } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { cn } from '@/design-system/utils/cn'
import { mockUsers } from '@/mocks/db'

export function DevPersonaSwitcher() {
  const { user, signOut, switchMockPersona } = useAuth()
  const pushToast = useUiShellStore((s) => s.pushToast)
  const navigate = useNavigate()

  if (!import.meta.env.DEV) return null

  return (
    <div className="fixed right-4 bottom-4 z-40">
      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-surface-elevated px-3 text-[11.5px] font-semibold text-text-primary shadow-[var(--shadow-floating)] transition-colors hover:bg-surface-hover"
          >
            <Users className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
            <span>Dev Persona: {user?.roleName ?? 'Guest'}</span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            side="top"
            align="end"
            sideOffset={8}
            className="z-50 w-72 rounded-[16px] border border-border-subtle bg-surface-elevated p-2 shadow-[var(--shadow-floating)]"
          >
            <p className="px-2.5 py-1 text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
              Switch Mock Persona (DEV)
            </p>
            <div className="flex flex-col gap-1">
              {mockUsers.map((u) => {
                const active = user?.email === u.email
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={async () => {
                      await switchMockPersona(u.email)
                      pushToast({
                        title: `Switched to ${u.name}`,
                        description: `Role: ${u.roleName} • ${u.scopes.length} project(s) scoped`,
                        tone: 'info',
                      })
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-2 text-left transition-colors',
                      active ? 'bg-brand-soft text-brand-soft-text' : 'hover:bg-surface-hover',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold">{u.name}</p>
                      <p className="truncate font-mono text-[11px] text-text-secondary">
                        {u.email}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-text-primary">
                      {u.roleName}
                    </span>
                  </button>
                )
              })}
              {user && (
                <button
                  type="button"
                  onClick={async () => {
                    await signOut()
                    navigate('/login', { replace: true })
                  }}
                  className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-[10px] border-t border-border-subtle px-2.5 py-2 text-left text-[12.5px] font-semibold text-brand-soft-text transition-colors hover:bg-brand-soft"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Sign out (Guest)</span>
                </button>
              )}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
