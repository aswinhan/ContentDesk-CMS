import { useEffect, useMemo, useState } from 'react'
import { FileCode2, FolderOpen, KeyRound, Layers, Package, Search, Shield } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useAuth, usePermissions } from '@/core/auth/AuthProvider'
import { Permission } from '@/core/auth/permissions'
import { selectScopedLqaCount } from '@/core/lqa/lqaSelectors'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { RoundedModal } from '@/design-system/primitives/RoundedModal'
import {
  mockContainers,
  mockDb,
  mockEnvironments,
  mockProjects,
  mockStaticTextKeys,
  mockSvgAssets,
} from '@/mocks/db'

interface PaletteItem {
  id: string
  category: 'Screen' | 'Project' | 'Environment' | 'Container' | 'StaticText' | 'SVG'
  title: string
  subtitle: string
  href: string
  onSelect?: () => void
}

export function CommandPalette() {
  const open = useUiShellStore((s) => s.commandPaletteOpen)
  const setOpen = useUiShellStore((s) => s.setCommandPaletteOpen)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const { user } = useAuth()
  const { hasPermission, hasProjectAccess, hasEnvironmentAccess } = usePermissions()
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const scopedLqaCount = useMemo(
    () => selectScopedLqaCount(mockDb.lqaQueueItems, user),
    [user],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOpen])

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [
      { id: 'scr-dash', category: 'Screen', title: 'Dashboard & Projects', subtitle: 'Overview & KPIs', href: '/' },
    ]

    if (hasPermission(Permission.LQA_REVIEW)) {
      list.push({
        id: 'scr-lqa',
        category: 'Screen',
        title: 'LQA Review Queue',
        subtitle: `${scopedLqaCount} ${scopedLqaCount === 1 ? 'item' : 'items'} pending human review`,
        href: '/lqa',
      })
    }
    if (
      hasPermission(Permission.GLOSSARY_MANAGE) ||
      hasPermission(Permission.STATICTEXT_WRITE) ||
      hasPermission(Permission.LQA_REVIEW)
    ) {
      list.push({
        id: 'scr-lang',
        category: 'Screen',
        title: 'Language Hub',
        subtitle: 'Glossary & Translation Memory',
        href: '/language-hub',
      })
    }
    if (hasPermission(Permission.EXCEL_IMPORT)) {
      list.push({
        id: 'scr-excel',
        category: 'Screen',
        title: 'Excel Import',
        subtitle: 'Upload .xlsx & resolve conflicts',
        href: '/excel-import',
      })
    }
    if (hasPermission(Permission.DELIVERY_VIEW)) {
      list.push({
        id: 'scr-del',
        category: 'Screen',
        title: 'Delivery & Exports',
        subtitle: 'Web .json, Excel .xlsx, SVG .zip',
        href: '/delivery',
      })
      list.push({
        id: 'scr-api',
        category: 'Screen',
        title: 'API & Webhooks',
        subtitle: 'Tokens & Active Prod switch',
        href: '/api-webhooks',
      })
    }
    if (hasPermission(Permission.AUDIT_VIEW)) {
      list.push({
        id: 'scr-audit',
        category: 'Screen',
        title: 'Activity Audit',
        subtitle: 'SHA-256 chain diffs',
        href: '/admin/audit',
      })
    }
    if (hasPermission(Permission.ADMIN_RBAC)) {
      list.push({
        id: 'scr-master-data',
        category: 'Screen',
        title: 'Master Data & AI',
        subtitle: 'AI provider, locales & domains',
        href: '/admin/master-data',
      })
      list.push({
        id: 'scr-rbac',
        category: 'Screen',
        title: 'Users & RBAC',
        subtitle: 'Role permissions & user scopes',
        href: '/admin/rbac',
      })
    }
    if (hasPermission(Permission.ADMIN_BACKUP)) {
      list.push({
        id: 'scr-backup',
        category: 'Screen',
        title: 'Database Backup',
        subtitle: 'SQL snapshots & restore',
        href: '/admin/backup',
      })
    }

    for (const p of mockProjects) {
      if (!hasProjectAccess(p.id)) continue
      list.push({
        id: p.id,
        category: 'Project',
        title: p.name,
        subtitle: `${p.description} • ${p.activeProdLabel} live`,
        href: '/containers',
        onSelect: () => setActiveScope(p.id, p.activeProdEnvId),
      })
    }

    for (const e of mockEnvironments) {
      if (!hasEnvironmentAccess(e.projectId, e.id)) continue
      const proj = mockProjects.find((p) => p.id === e.projectId)
      list.push({
        id: e.id,
        category: 'Environment',
        title: `${proj?.name ?? e.projectId} › ${e.name}`,
        subtitle: e.isActiveProduction ? 'Active Production Alias' : `${e.keyCount} keys`,
        href: '/environments',
        onSelect: () => setActiveScope(e.projectId, e.id),
      })
    }

    for (const c of mockContainers) {
      if (!hasProjectAccess(c.projectId)) continue
      if (c.environmentId && !hasEnvironmentAccess(c.projectId, c.environmentId)) continue
      list.push({
        id: c.id,
        category: 'Container',
        title: c.name,
        subtitle: `${c.staticTextCount} StaticText • ${c.svgCount} SVGs`,
        href: '/containers',
      })
    }

    for (const k of mockStaticTextKeys) {
      if (!hasEnvironmentAccess(k.projectId, k.environmentId)) continue
      list.push({
        id: k.id,
        category: 'StaticText',
        title: k.keyPath,
        subtitle: k.enUsValue,
        href: '/containers/statictext',
      })
    }

    for (const s of mockSvgAssets) {
      if (!hasEnvironmentAccess(s.projectId, s.environmentId)) continue
      list.push({
        id: s.id,
        category: 'SVG',
        title: s.keyPath,
        subtitle: `sha256:${s.sha256} • ${s.localizedLocales.join(', ')}`,
        href: '/containers/svg',
      })
    }

    return list
  }, [hasPermission, hasProjectAccess, hasEnvironmentAccess, scopedLqaCount, setActiveScope])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items.slice(0, 10)
    return items
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q),
      )
      .slice(0, 12)
  }, [items, query])

  const categoryIcon = (cat: PaletteItem['category']) => {
    switch (cat) {
      case 'Project':
        return <FolderOpen className="h-4 w-4 text-kpi-sky-text" strokeWidth={1.75} />
      case 'Environment':
        return <Layers className="h-4 w-4 text-kpi-mint-text" strokeWidth={1.75} />
      case 'Container':
        return <Package className="h-4 w-4 text-kpi-cream-text" strokeWidth={1.75} />
      case 'StaticText':
        return <KeyRound className="h-4 w-4 text-primary" strokeWidth={1.75} />
      case 'SVG':
        return <FileCode2 className="h-4 w-4 text-kpi-peach-text" strokeWidth={1.75} />
      default:
        return <Shield className="h-4 w-4 text-text-secondary" strokeWidth={1.75} />
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery('')
      }}
      title="Command Palette"
      subtitle="Fuzzy jump across assigned Projects, Environments, Containers, StaticText & SVGs"
      icon={<Search className="h-5 w-5" strokeWidth={1.75} />}
      maxWidthClass="md:max-w-[640px]"
    >
      <div className="flex flex-col gap-3">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-text-muted"
            strokeWidth={1.75}
          />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type project, key (e.g. wizard.torque), SVG, or screen..."
            className="h-11 w-full rounded-[12px] border border-border-strong bg-surface-subtle pr-4 pl-10 text-[14px] text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        <div className="flex max-h-[340px] flex-col gap-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-text-secondary">
              No matching resources in your RBAC scope.
            </p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onSelect?.()
                  navigate(item.href)
                  setOpen(false)
                  setQuery('')
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors hover:bg-surface-hover"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-surface-subtle">
                    {categoryIcon(item.category)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[13px] font-medium text-text-primary">
                      {item.title}
                    </p>
                    <p className="truncate text-[12px] text-text-secondary">{item.subtitle}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                  {item.category}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </RoundedModal>
  )
}
