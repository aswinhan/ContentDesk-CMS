import { useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Bell, CheckCheck, Menu, Search } from 'lucide-react'
import { Link, matchPath, useLocation, useNavigate } from 'react-router'
import { useAuth, usePermissions } from '@/core/auth/AuthProvider'
import { selectScopedLqaItems } from '@/core/lqa/lqaSelectors'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { mockContainers, mockDb, mockEnvironments, mockNotifications, mockProjects, mockStaticTextKeys, mockSvgAssets } from '@/mocks/db'

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/environments': 'Environments',
  '/containers': 'Containers',
  '/lqa': 'LQA Review Queue',
  '/lqa-queue': 'LQA Review Queue',
  '/excel-import': 'Excel Import',
  '/language-hub': 'Language Hub',
  '/delivery': 'Delivery & Exports',
  '/api-webhooks': 'API & Webhooks',
  '/admin/master-data': 'Master Data & AI',
  '/admin/rbac': 'Users & RBAC',
  '/admin/audit': 'Activity Audit',
  '/admin/backup': 'Database Backup',
  '/admin/backups': 'Database Backup',
}

export function TopContextBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { hasPermission, hasProjectAccess, hasEnvironmentAccess } = usePermissions()

  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const activeEnvironmentId = useUiShellStore((s) => s.activeEnvironmentId)
  const setMobileDrawerOpen = useUiShellStore((s) => s.setMobileDrawerOpen)
  const setCommandPaletteOpen = useUiShellStore((s) => s.setCommandPaletteOpen)
  const pushToast = useUiShellStore((s) => s.pushToast)

  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())

  const scopedLqaItems = useMemo(
    () => selectScopedLqaItems(mockDb.lqaQueueItems, user),
    [user],
  )
  const scopedLqaCount = scopedLqaItems.length

  const scopedNotifications = useMemo(() => {
    return mockNotifications
      .filter((n) => {
        if (n.permission && !hasPermission(n.permission)) return false
        if (n.projectId && !hasProjectAccess(n.projectId)) return false
        if (n.projectId && n.environmentId && !hasEnvironmentAccess(n.projectId, n.environmentId)) {
          return false
        }
        if (n.id === 'notif-1' && scopedLqaCount === 0) return false
        return true
      })
      .map((n) => {
        const unread = n.unread && !readIds.has(n.id)
        if (n.id === 'notif-1') {
          return {
            ...n,
            unread,
            title: `${scopedLqaCount} ${scopedLqaCount === 1 ? 'item' : 'items'} awaiting LQA Review`,
            body: 'Scoped AI drafts and Rule QA flags are ready for sign-off.',
          }
        }
        return { ...n, unread }
      })
  }, [hasPermission, hasProjectAccess, hasEnvironmentAccess, scopedLqaCount, readIds])

  const unreadCount = scopedNotifications.filter((n) => n.unread).length

  const scopedProjects = useMemo(
    () => mockProjects.filter((p) => hasProjectAccess(p.id)),
    [hasProjectAccess],
  )
  const activeProject =
    scopedProjects.find((p) => p.id === activeProjectId) ?? scopedProjects[0] ?? null

  const scopedEnvs = useMemo(() => {
    if (!activeProject) return []
    return mockEnvironments.filter(
      (e) =>
        e.projectId === activeProject.id && hasEnvironmentAccess(activeProject.id, e.id),
    )
  }, [activeProject, hasEnvironmentAccess])

  const activeEnv = scopedEnvs.find((e) => e.id === activeEnvironmentId) ?? scopedEnvs[0] ?? null

  const svgEditorMatch = matchPath(
    '/projects/:projectId/envs/:envId/containers/:containerId/svgs/:keyId',
    location.pathname,
  )
  const editorMatch = matchPath(
    '/projects/:projectId/envs/:envId/containers/:containerId/static-texts/:keyId',
    location.pathname,
  )
  const containerWorkspaceMatch = matchPath(
    '/projects/:projectId/envs/:envId/containers/:containerId',
    location.pathname,
  )
  const isSvgEditor =
    Boolean(svgEditorMatch) || location.pathname === '/editor/svg'
  const isStaticTextEditor =
    Boolean(editorMatch) || location.pathname === '/editor/statictext'
  const isContainerWorkspace =
    Boolean(containerWorkspaceMatch) || location.pathname === '/containers/statictext'
  const activeContainerId =
    svgEditorMatch?.params.containerId ??
    editorMatch?.params.containerId ??
    containerWorkspaceMatch?.params.containerId ??
    'ctr-drive-sizing'
  const activeContainer = mockContainers.find(
    (c) => c.id === activeContainerId || c.slug === activeContainerId,
  )
  const activeKeyId = svgEditorMatch?.params.keyId ?? editorMatch?.params.keyId
  const activeKey = activeKeyId
    ? (mockStaticTextKeys.find((k) => k.id === activeKeyId || k.keyPath === activeKeyId) ??
      mockSvgAssets.find((a) => a.id === activeKeyId || a.keyPath === activeKeyId))
    : undefined

  const isLanguageHub = location.pathname === '/language-hub'
  const languageHubTabLabel =
    new URLSearchParams(location.search).get('tab') === 'tm'
      ? 'Translation Memory'
      : 'Glossary'

  const isEnvironmentsRoute =
    location.pathname === '/environments' || location.pathname.endsWith('/environments')
  const isContainersRoute =
    location.pathname === '/containers' || location.pathname.endsWith('/containers')
  const pageTitle = isLanguageHub
    ? languageHubTabLabel
    : isStaticTextEditor || isSvgEditor
    ? activeKeyId === 'new'
      ? 'New StaticText'
      : (activeKey?.keyPath ?? activeKeyId ?? (isSvgEditor ? 'SVG Locale Manager' : 'StaticText Editor'))
    : isContainerWorkspace
      ? (activeContainer?.slug ?? activeContainerId)
      : isEnvironmentsRoute
        ? 'Environments'
        : isContainersRoute
          ? 'Containers'
          : (ROUTE_TITLES[location.pathname] ?? 'Workspace')

  const markAllRead = () => {
    setReadIds(new Set(scopedNotifications.map((n) => n.id)))
    pushToast({
      title: 'Notifications cleared',
      description: 'All workspace alerts marked as read.',
      tone: 'success',
    })
  }

  return (
    <header className="w-full px-4 pt-3 md:px-6 md:pt-4">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 rounded-[20px] border border-border-subtle bg-surface px-3 shadow-[var(--shadow-resting)] md:h-16 md:rounded-none md:border-none md:bg-transparent md:px-0 md:shadow-none">
        {/* Left: Mobile Menu + Breadcrumbs */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-primary hover:bg-surface-hover md:hidden"
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          </button>

          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
            <Link
              to="/"
              className="hidden text-text-secondary transition-colors hover:text-text-primary sm:inline"
            >
              ContentDesk
            </Link>
            {location.pathname === '/' ? (
              <>
                <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="hidden font-medium text-text-secondary sm:inline">
                  Dashboard
                </span>
                <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold text-text-primary">Projects</span>
              </>
            ) : isLanguageHub ? (
              <>
                <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="hidden font-medium text-text-secondary sm:inline">
                  Language Hub
                </span>
                <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold text-text-primary">{pageTitle}</span>
              </>
            ) : (
              <>
                {activeProject && (
                  <>
                    <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                      /
                    </span>
                    <span className="hidden font-medium text-text-secondary sm:inline">
                      {activeProject.name}
                    </span>
                  </>
                )}
                {(isContainersRoute || isContainerWorkspace || isStaticTextEditor || isSvgEditor) && activeEnv && (
                  <>
                    <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                      /
                    </span>
                    <span className="hidden font-mono font-medium text-text-secondary sm:inline">
                      {activeEnv.name}
                    </span>
                  </>
                )}
                {(isStaticTextEditor || isSvgEditor) && activeContainer && (
                  <>
                    <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                      /
                    </span>
                    <span className="hidden font-mono font-medium text-text-secondary sm:inline">
                      {activeContainer.slug}
                    </span>
                  </>
                )}
                <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold text-text-primary">{pageTitle}</span>
              </>
            )}
          </nav>
        </div>

        {/* Center: Clean Scoped Search Bar (no Ctrl+K badge) */}
        <div className="hidden max-w-[380px] flex-1 lg:flex">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="theme-transition flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-full border border-border-subtle bg-surface px-4 text-[13px] text-text-muted shadow-[var(--shadow-resting)] transition-colors hover:border-border-strong hover:text-text-secondary"
          >
            <Search className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">Search projects, keys, SVGs...</span>
          </button>
        </div>

        {/* Right: Mobile Search Trigger + Scoped Notification Bell */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Mobile & Tablet Search Trigger */}
          <button
            type="button"
            aria-label="Open Command Palette"
            onClick={() => setCommandPaletteOpen(true)}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary md:h-10 md:w-10 lg:hidden"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>

          {/* Notification Bell Popover */}
          <Popover.Root>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label={`${unreadCount} unread notifications`}
                className="relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface text-text-primary shadow-[var(--shadow-resting)] transition-colors hover:bg-surface-hover md:h-10 md:w-10"
              >
                <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
                {unreadCount > 0 && (
                  <span className="tabular-nums absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-on-primary">
                    {unreadCount}
                  </span>
                )}
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                sideOffset={8}
                className="z-50 w-80 rounded-[16px] border border-border-subtle bg-surface-elevated p-2 shadow-[var(--shadow-floating)]"
              >
                <div className="flex items-center justify-between px-2.5 py-2">
                  <span className="text-[13px] font-semibold text-text-primary">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-primary hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  {scopedNotifications.length === 0 ? (
                    <p className="px-2.5 py-4 text-center text-[12.5px] text-text-muted">
                      No notifications for your assigned scope.
                    </p>
                  ) : (
                    scopedNotifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => navigate(n.href)}
                        className="flex w-full cursor-pointer flex-col gap-0.5 rounded-[10px] p-2.5 text-left transition-colors hover:bg-surface-hover"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-text-primary">
                            {n.unread && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                            )}
                            {n.title}
                          </span>
                          <span className="tabular-nums shrink-0 text-[11px] text-text-muted">
                            {n.timeAgo}
                          </span>
                        </div>
                        <p className="text-[12px] text-text-secondary">{n.body}</p>
                      </button>
                    ))
                  )}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </div>
    </header>
  )
}
