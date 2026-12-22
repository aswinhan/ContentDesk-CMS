import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ChevronDown,
  CloudDownload,
  Database,
  FileSpreadsheet,
  FolderOpen,
  History,
  Languages,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sparkles,
  Sun,
  Webhook,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { useAuth, usePermissions } from '@/core/auth/AuthProvider'
import { Permission } from '@/core/auth/permissions'
import { selectScopedLqaCount } from '@/core/lqa/lqaSelectors'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { AppTooltip } from '@/design-system/primitives/AppTooltip'
import { SpringSwitch } from '@/design-system/primitives/SpringSwitch'
import { cn } from '@/design-system/utils/cn'
import { mockDb, mockProjects } from '@/mocks/db'

interface NavItem {
  id: string
  label: string
  to: string
  icon: ReactNode
  badgeCount?: number
  permission?: string
}

export function FloatingSidebar() {
  const { user, signOut } = useAuth()
  const { hasPermission, hasProjectAccess } = usePermissions()
  const theme = useUiShellStore((s) => s.theme)
  const toggleTheme = useUiShellStore((s) => s.toggleTheme)
  const collapsed = useUiShellStore((s) => s.sidebarCollapsed)
  const setCollapsed = useUiShellStore((s) => s.setSidebarCollapsed)
  const toggleCollapsed = useUiShellStore((s) => s.toggleSidebarCollapsed)
  const mobileDrawerOpen = useUiShellStore((s) => s.mobileDrawerOpen)
  const setMobileDrawerOpen = useUiShellStore((s) => s.setMobileDrawerOpen)
  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const lqaPendingCount = useMemo(
    () => selectScopedLqaCount(mockDb.lqaQueueItems, user),
    [user],
  )

  const [projectsExpanded, setProjectsExpanded] = useState(true)
  const location = useLocation()
  const navigate = useNavigate()

  // Default collapsed on tablet (768–1279px) on first mount if not explicitly expanded
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const w = window.innerWidth
      if (w >= 768 && w < 1280) {
        setCollapsed(true)
      }
    }
  }, [setCollapsed])

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileDrawerOpen(false)
  }, [location.pathname, setMobileDrawerOpen])

  const scopedProjects = mockProjects.filter((p) => hasProjectAccess(p.id))

  const workspaceItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      to: '/',
      icon: <LayoutDashboard className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
    },
    {
      id: 'environments',
      label: 'Environments',
      to: '/environments',
      icon: <Layers className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
    },
    {
      id: 'containers',
      label: 'Containers',
      to: '/containers',
      icon: <Package className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
    },
    {
      id: 'lqa',
      label: 'LQA Review Queue',
      to: '/lqa',
      icon: <ListChecks className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
      badgeCount: lqaPendingCount,
      permission: Permission.LQA_REVIEW,
    },
    {
      id: 'excel',
      label: 'Excel Import',
      to: '/excel-import',
      icon: <FileSpreadsheet className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
      permission: Permission.EXCEL_IMPORT,
    },
    ...(hasPermission(Permission.GLOSSARY_MANAGE) ||
    hasPermission(Permission.STATICTEXT_WRITE) ||
    hasPermission(Permission.LQA_REVIEW)
      ? [
          {
            id: 'language-hub',
            label: 'Language Hub',
            to: '/language-hub',
            icon: <Languages className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
          },
        ]
      : []),
  ].filter((item) => !item.permission || hasPermission(item.permission))

  const deliveryItems: NavItem[] = [
    {
      id: 'delivery',
      label: 'Delivery & Exports',
      to: '/delivery',
      icon: <CloudDownload className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
      permission: Permission.DELIVERY_VIEW,
    },
    {
      id: 'api-webhooks',
      label: 'API & Webhooks',
      to: '/api-webhooks',
      icon: <Webhook className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
      permission: Permission.DELIVERY_VIEW,
    },
  ].filter((item) => !item.permission || hasPermission(item.permission))

  const adminItems: NavItem[] = [
    {
      id: 'master-data',
      label: 'Master Data & AI',
      to: '/admin/master-data',
      icon: <Sparkles className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
      permission: Permission.ADMIN_RBAC,
    },
    {
      id: 'rbac',
      label: 'Users & RBAC',
      to: '/admin/rbac',
      icon: <ShieldCheck className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
      permission: Permission.ADMIN_RBAC,
    },
    {
      id: 'audit',
      label: 'Activity Audit',
      to: '/admin/audit',
      icon: <History className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
      permission: Permission.AUDIT_VIEW,
    },
    {
      id: 'backup',
      label: 'Database Backup',
      to: '/admin/backup',
      icon: <Database className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />,
      permission: Permission.ADMIN_BACKUP,
    },
  ].filter((item) => !item.permission || hasPermission(item.permission))

  const renderNavItem = (item: NavItem, isRail: boolean) => {
    const isActive =
      item.to === '/'
        ? location.pathname === '/'
        : item.to === '/environments'
          ? location.pathname === '/environments' || location.pathname.endsWith('/environments')
          : item.to === '/lqa'
            ? location.pathname === '/lqa' || location.pathname === '/lqa-queue'
            : item.to === '/containers'
            ? location.pathname === '/containers' ||
              location.pathname.endsWith('/containers') ||
              location.pathname.includes('/containers/')
            : location.pathname.startsWith(item.to)

    const linkContent = (
      <NavLink
        to={item.to}
        className={cn(
          'theme-transition relative flex items-center rounded-full font-semibold transition-all duration-150 ease-[var(--ease-tactile-snap)]',
          isRail ? 'mx-auto h-11 w-11 justify-center' : 'h-[42px] justify-between gap-3 px-3.5',
          isActive
            ? 'bg-primary text-on-primary shadow-[var(--shadow-cta-glow)]'
            : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary',
        )}
      >
        <span className="flex min-w-0 items-center gap-3">
          {item.icon}
          {!isRail && (
            <motion.span
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.14 }}
              className="truncate text-[13px]"
            >
              {item.label}
            </motion.span>
          )}
        </span>

        {!isRail && item.badgeCount !== undefined && (
          <span
            className={cn(
              'tabular-nums inline-flex h-5 min-w-[22px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold',
              isActive
                ? 'bg-on-primary/20 text-on-primary'
                : 'bg-brand-soft text-brand-soft-text',
            )}
          >
            {item.badgeCount}
          </span>
        )}

        {isRail && item.badgeCount !== undefined && item.badgeCount > 0 && (
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-surface" />
        )}
      </NavLink>
    )

    if (isRail) {
      return (
        <AppTooltip
          key={item.id}
          side="right"
          content={
            item.badgeCount !== undefined ? `${item.label} • ${item.badgeCount} pending` : item.label
          }
        >
          {linkContent}
        </AppTooltip>
      )
    }

    return <div key={item.id}>{linkContent}</div>
  }

  const sidebarBody = (isRail: boolean, isMobile = false) => (
    <div className="flex h-full min-h-0 flex-col">
      {/* Pinned Top: Brand Header */}
      <div
        className={cn(
          'flex shrink-0 items-center gap-2 pb-4',
          isRail ? 'flex-col justify-center' : 'justify-between',
        )}
      >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-on-primary shadow-[var(--shadow-cta-glow)]"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                <path d="M12 3L3 7.5L12 12L21 7.5L12 3Z" fill="currentColor" />
                <path
                  d="M3 12L12 16.5L21 12"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M3 16.5L12 21L21 16.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            {!isRail && (
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-bold leading-tight tracking-[-0.01em] text-text-primary">
                  ContentDesk
                </span>
                <span className="truncate text-[11px] font-semibold tracking-[0.04em] text-text-secondary">
                  CMS &amp; Localization
                </span>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileDrawerOpen(false)}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle text-text-secondary hover:bg-surface-hover hover:text-text-primary"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          ) : (
            <AppTooltip
              side="right"
              content={isRail ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <button
                type="button"
                aria-label={isRail ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={toggleCollapsed}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
              >
                {isRail ? (
                  <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            </AppTooltip>
          )}
        </div>

      {/* Scrollable Middle: Navigation Groups */}
      <nav
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-0.5"
        aria-label="Workspace navigation"
      >
          {/* WORKSPACE */}
          <div className="flex flex-col gap-1">
            {!isRail && (
              <span className="px-3 pb-1 text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
                Workspace
              </span>
            )}

            {renderNavItem(workspaceItems[0]!, isRail)}

            {/* Expandable Projects Tree */}
            {isRail ? (
              <AppTooltip side="right" content={`Projects (${scopedProjects.length} assigned)`}>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  aria-label="Projects"
                  className="mx-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                >
                  <FolderOpen className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </button>
              </AppTooltip>
            ) : (
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => setProjectsExpanded((v) => !v)}
                  aria-expanded={projectsExpanded}
                  className="flex h-[42px] cursor-pointer items-center justify-between gap-2 rounded-full px-3.5 text-[13px] font-semibold text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                >
                  <span className="flex items-center gap-3">
                    <FolderOpen className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                    <span>Projects</span>
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 transition-transform duration-200',
                      projectsExpanded ? 'rotate-0' : '-rotate-90',
                    )}
                    strokeWidth={1.75}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {projectsExpanded && scopedProjects.length > 0 && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="flex flex-col gap-0.5 overflow-hidden pl-9"
                    >
                      {scopedProjects.map((proj) => {
                        const selected = proj.id === activeProjectId
                        return (
                          <button
                            key={proj.id}
                            type="button"
                            onClick={() => {
                              setActiveScope(proj.id, proj.activeProdEnvId)
                              navigate('/containers')
                            }}
                            className={cn(
                              'flex h-8 cursor-pointer items-center justify-between rounded-[12px] px-3 text-[13px] font-semibold transition-colors',
                              selected
                                ? 'bg-brand-soft text-brand-soft-text'
                                : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary',
                            )}
                          >
                            <span className="truncate">{proj.name}</span>
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-status-published" />
                          </button>
                        )
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {workspaceItems.slice(1).map((item) => renderNavItem(item, isRail))}
          </div>

          {/* DELIVERY */}
          {deliveryItems.length > 0 && (
            <div className="flex flex-col gap-1">
              {!isRail && (
                <span className="px-3 pb-1 text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
                  Delivery
                </span>
              )}
              {deliveryItems.map((item) => renderNavItem(item, isRail))}
            </div>
          )}

          {/* ADMINISTRATION */}
          {adminItems.length > 0 && (
            <div className="flex flex-col gap-1">
              {!isRail && (
                <span className="px-3 pb-1 text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
                  Administration
                </span>
              )}
              {adminItems.map((item) => renderNavItem(item, isRail))}
            </div>
          )}
        </nav>

      {/* Pinned Bottom: Footer Stack */}
      <div className="flex shrink-0 flex-col gap-3 border-t border-border-subtle pt-4">
        {/* 1. Live Scope Pill */}
        {!isRail && (
          <div className="flex items-center gap-2 rounded-[14px] bg-kpi-mint-bg px-3 py-2 text-kpi-mint-text">
            <span className="h-2 w-2 shrink-0 rounded-full bg-status-published" aria-hidden="true" />
            <span className="tabular-nums truncate text-[12.5px] font-semibold">
              Active Prod: {scopedProjects.length} Live
            </span>
          </div>
        )}

        {/* 2. Dark Mode Switch */}
        {isRail ? (
          <AppTooltip
            side="right"
            content={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Soft Dark Mode'}
          >
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="mx-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface-subtle text-text-primary transition-colors hover:bg-surface-hover"
            >
              <motion.span
                key={theme}
                initial={{ rotate: -45, scale: 0.85 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ duration: 0.22 }}
              >
                {theme === 'dark' ? (
                  <Moon className="h-[18px] w-[18px] text-kpi-cream-text" strokeWidth={1.75} />
                ) : (
                  <Sun className="h-[18px] w-[18px] text-text-secondary" strokeWidth={1.75} />
                )}
              </motion.span>
            </button>
          </AppTooltip>
        ) : (
          <div className="flex h-9 items-center justify-between gap-2 rounded-full px-2">
            <span className="flex items-center gap-2.5 text-[13px] font-semibold text-text-secondary">
              <motion.span
                key={theme}
                initial={{ rotate: -45, scale: 0.85 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ duration: 0.22 }}
              >
                {theme === 'dark' ? (
                  <Moon className="h-[18px] w-[18px] text-kpi-cream-text" strokeWidth={1.75} />
                ) : (
                  <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} />
                )}
              </motion.span>
              <span>Dark mode</span>
            </span>
            <SpringSwitch
              checked={theme === 'dark'}
              onCheckedChange={() => toggleTheme()}
              aria-label="Toggle Dark mode"
            />
          </div>
        )}

        {/* 3. User Tile */}
        {user && (
          <div
            className={cn(
              'flex items-center pt-1',
              isRail ? 'justify-center' : 'justify-between gap-2',
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-[12px] font-semibold text-on-primary">
                {user.initials}
              </div>
              {!isRail && (
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] font-semibold text-text-primary">
                    {user.name}
                  </span>
                  <span className="truncate text-[12px] text-text-secondary">
                    {user.roleName}
                  </span>
                </div>
              )}
            </div>
            {!isRail && (
              <AppTooltip content="Sign out">
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      await signOut()
                      navigate('/login', { replace: true })
                    })()
                  }}
                  aria-label="Sign out"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </AppTooltip>
            )}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop & Tablet Floating Sidebar */}
      <motion.aside
        aria-label="Primary Workspace Navigation"
        initial={false}
        animate={{ width: collapsed ? 76 : 260 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'theme-transition sticky top-4 m-4 hidden h-[calc(100vh-2rem)] shrink-0 flex-col rounded-[20px] border border-border-subtle bg-surface shadow-[var(--shadow-resting)] md:flex',
          collapsed ? 'px-2.5 py-4' : 'p-4',
        )}
      >
        {sidebarBody(collapsed, false)}
      </motion.aside>

      {/* Mobile (<768px) Rounded Slide-Over Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 backdrop-blur-[4px]"
              style={{ backgroundColor: 'var(--color-scrim)' }}
            />
            <motion.aside
              aria-label="Mobile Navigation Drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col rounded-r-[24px] border-r border-border-subtle bg-surface p-4 shadow-[var(--shadow-modal)]"
            >
              {sidebarBody(false, true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
