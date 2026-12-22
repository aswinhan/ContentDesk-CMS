import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  ClipboardCheck,
  Copy,
  FolderKanban,
  Layers,
  LayoutGrid,
  List,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useNavigate } from 'react-router'
import { useAuth, usePermissions } from '@/core/auth/AuthProvider'
import { Permission, RoleId } from '@/core/auth/permissions'
import { useAsyncJobTracker } from '@/core/jobs/useAsyncJobTracker'
import { canAccessLqaQueue, selectScopedLqaCount } from '@/core/lqa/lqaSelectors'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { mockDb } from '@/mocks/db'
import {
  AppTooltip,
  CharcoalFilterBar,
  EmptyStateCard,
  PastelKpiCard,
  PillButton,
  SkeletonShimmer,
  StatusPill,
} from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import { ProjectFormModal } from '@/features/projects/ProjectFormModal'
import {
  useDashboardSummary,
  useScopedProjects,
  type ProjectRecord,
} from '@/features/projects/projectsApi'

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function useCountUp(value: number): number {
  const shouldReduceMotion = useReducedMotion()
  const [displayValue, setDisplayValue] = useState(value)

  useEffect(() => {
    if (shouldReduceMotion) {
      return
    }
    let frameId = 0
    const duration = 360
    const start = performance.now()

    const tick = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - start) / duration))
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayValue(Math.round(value * eased))
      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      }
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [value, shouldReduceMotion])

  return shouldReduceMotion ? value : displayValue
}

const SQUIRCLE_CLASSES: Record<ProjectRecord['slotColor'], string> = {
  sky: 'bg-kpi-sky-bg text-kpi-sky-text',
  mint: 'bg-kpi-mint-bg text-kpi-mint-text',
  peach: 'bg-kpi-peach-bg text-kpi-peach-text',
}

const DOT_CLASSES: Record<ProjectRecord['slotColor'], string> = {
  sky: 'bg-kpi-sky-text',
  mint: 'bg-kpi-mint-text',
  peach: 'bg-kpi-peach-text',
}

export function DashboardPage() {
  const { user } = useAuth()
  const { hasPermission } = usePermissions()
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const pushToast = useUiShellStore((s) => s.pushToast)
  const createModalOpen = useUiShellStore((s) => s.createProjectModalOpen)
  const setCreateModalOpen = useUiShellStore((s) => s.setCreateProjectModalOpen)
  const navigate = useNavigate()

  const canCreateProject = hasPermission(Permission.PROJECT_CREATE)
  const canDuplicateProject = hasPermission(Permission.PROJECT_DUPLICATE)
  const showLqaKpi = canAccessLqaQueue(user)
  const isReviewer = user?.roleId === RoleId.REVIEWER

  const [filterChip, setFilterChip] = useState('all')
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [duplicateTarget, setDuplicateTarget] = useState<ProjectRecord | null>(null)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)

  useAsyncJobTracker(activeJobId)

  const projectsQuery = useScopedProjects()
  const summaryQuery = useDashboardSummary()

  const scopedProjects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const summary = summaryQuery.data

  const filteredProjects = useMemo(() => {
    return scopedProjects.filter((p) => {
      if (filterChip === 'live' && !p.activeProdLabel) return false
      if (filterChip === 'lqa' && p.pendingLqaCount === 0) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.activeProdLabel.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [scopedProjects, filterChip, search])

  const totalStaticText = scopedProjects.reduce((acc, p) => acc + p.staticTextCount, 0)
  const totalSvgs = scopedProjects.reduce((acc, p) => acc + p.svgCount, 0)
  const totalKeys = totalStaticText + totalSvgs
  const totalPendingLqa = useMemo(
    () => selectScopedLqaCount(mockDb.lqaQueueItems, user),
    [user],
  )
  const activeLocales = summary?.activeLocalesCount ?? (scopedProjects.length > 0 ? 24 : 0)

  const animatedProjectsCount = useCountUp(scopedProjects.length)
  const animatedKeysCount = useCountUp(totalKeys)
  const animatedLqaCount = useCountUp(totalPendingLqa)

  const firstName = user?.name.split(' ')[0] ?? 'Aswin'
  const isLoading = projectsQuery.isLoading || summaryQuery.isLoading

  if (isLoading) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading workspace dashboard">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <div className="cd-skeleton h-8 w-64 rounded-[10px]" />
            <div className="cd-skeleton h-4 w-80 rounded-full" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="cd-skeleton h-10 w-32 rounded-full" />
            <div className="cd-skeleton h-10 w-36 rounded-full" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonShimmer variant="kpi" />
          <SkeletonShimmer variant="kpi" />
          <SkeletonShimmer variant="kpi" />
          <SkeletonShimmer variant="kpi" />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <SkeletonShimmer variant="card" />
          <SkeletonShimmer variant="card" />
          <SkeletonShimmer variant="card" />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[3fr_2fr]">
          <div className="rounded-[20px] border border-border-subtle bg-surface p-5">
            <SkeletonShimmer variant="table-row" />
            <SkeletonShimmer variant="table-row" />
            <SkeletonShimmer variant="table-row" />
          </div>
          <div className="rounded-[20px] border border-border-subtle bg-surface p-5">
            <SkeletonShimmer variant="table-row" />
            <SkeletonShimmer variant="table-row" />
            <SkeletonShimmer variant="table-row" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Greeting Header */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] font-bold leading-[1.25] tracking-[-0.02em] text-text-primary">
            {getTimeOfDayGreeting()}, {firstName}
          </h1>
          <p className="text-[13px] text-text-secondary">
            Showing {scopedProjects.length} assigned project
            {scopedProjects.length === 1 ? '' : 's'} across your RBAC scope • {activeLocales} active
            locales
          </p>
        </div>

        {canCreateProject && (
          <div className="flex flex-wrap items-center gap-2.5">
            <PillButton
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => setCreateModalOpen(true)}
            >
              Create Project
            </PillButton>
          </div>
        )}
      </motion.section>

      {/* Soft Pastel KPI Strip */}
      <motion.section
        aria-label="Workspace KPIs"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.035, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'grid grid-cols-1 gap-4 sm:grid-cols-2',
          showLqaKpi ? 'xl:grid-cols-4' : 'xl:grid-cols-3',
        )}
      >
        <PastelKpiCard
          slot="sky"
          label="Assigned Projects"
          value={animatedProjectsCount}
          subtitle={
            scopedProjects.length > 0
              ? `${scopedProjects.map((p) => p.name).join(', ')} • Scoped view`
              : 'No projects assigned'
          }
          icon={<FolderKanban className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="mint"
          label="Active Keys & SVGs"
          value={animatedKeysCount.toLocaleString()}
          subtitle={`${totalStaticText.toLocaleString()} StaticText • ${totalSvgs.toLocaleString()} SVGs`}
          sparklinePoints={
            totalKeys > 0 ? [4120, 4290, 4410, 4590, 4710, totalKeys] : [0, 0, 0, 0]
          }
          icon={<Layers className="h-5 w-5" strokeWidth={1.75} />}
        />
        {showLqaKpi && (
          <PastelKpiCard
            slot="peach"
            label="Pending LQA Review"
            value={animatedLqaCount}
            subtitle={
              totalPendingLqa > 0
                ? `${summary?.ruleQaFlagsCount ?? 0} Rule QA flags • ${summary?.aiDraftsCount ?? 0} AI Drafts`
                : 'All scoped LQA queues clear'
            }
            progressPct={totalPendingLqa > 0 ? 28 : 0}
            icon={<ClipboardCheck className="h-5 w-5" strokeWidth={1.75} />}
          />
        )}
        <PastelKpiCard
          slot="cream"
          label="Production Health"
          value={scopedProjects.length > 0 ? '100%' : '—'}
          subtitle={
            scopedProjects.length > 0
              ? `${scopedProjects.length}/${scopedProjects.length} Active Prod aliases live • en-US fallback OK`
              : 'No active production aliases in scope'
          }
          icon={<ShieldCheck className="h-5 w-5" strokeWidth={1.75} />}
        />
      </motion.section>

      {/* Projects Portfolio */}
      <section aria-label="Projects Portfolio" className="flex flex-col gap-4">
        <CharcoalFilterBar
          layoutGroupId="dashboard-projects-filter"
          chips={[
            { id: 'all', label: 'All Assigned', count: scopedProjects.length },
            {
              id: 'live',
              label: 'Production Live',
              count: scopedProjects.filter((p) => Boolean(p.activeProdLabel)).length,
            },
            {
              id: 'lqa',
              label: 'Pending LQA',
              count: scopedProjects.filter((p) => p.pendingLqaCount > 0).length,
            },
          ]}
          activeChipId={filterChip}
          onChipChange={setFilterChip}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Filter projects..."
          rightSlot={
            <div
              role="group"
              aria-label="Project layout view"
              className="inline-flex h-9 items-center rounded-full border border-border-subtle bg-surface p-1 shadow-[var(--shadow-resting)]"
            >
              {(
                [
                  { id: 'grid', label: 'Grid view', icon: LayoutGrid },
                  { id: 'list', label: 'List view', icon: List },
                ] as const
              ).map((opt) => {
                const IconComp = opt.icon
                const active = viewMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-label={opt.label}
                    aria-pressed={active}
                    onClick={() => setViewMode(opt.id)}
                    className={cn(
                      'relative inline-flex h-7 w-8 cursor-pointer items-center justify-center rounded-full transition-colors',
                      active
                        ? 'text-chip-active-text'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="projects-view-mode"
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-full bg-chip-active-bg"
                      />
                    )}
                    <IconComp className="relative z-10 h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                )
              })}
            </div>
          }
        />

        {scopedProjects.length === 0 ? (
          <EmptyStateCard
            icon={<FolderKanban className="h-6 w-6" strokeWidth={1.75} />}
            title="Awaiting Admin Scope Assignment"
            description="Your @in.abb.com account currently has Read-Only Viewer access with 0 scoped projects. Contact an Admin to get assigned to Projects & Environments."
            ctaLabel="Switch Demo Persona"
            onCtaClick={() =>
              pushToast({
                title: 'Use Dev Persona Switcher',
                description:
                  'Click "Dev Persona" in the bottom-right corner to test Admin/Dev/Reviewer.',
                tone: 'info',
              })
            }
          />
        ) : filteredProjects.length === 0 ? (
          <EmptyStateCard
            icon={<FolderKanban className="h-6 w-6" strokeWidth={1.75} />}
            title="No matching projects"
            description="Try clearing your search filter or switching back to All Assigned."
            ctaLabel="Reset Filters"
            onCtaClick={() => {
              setFilterChip('all')
              setSearch('')
            }}
          />
        ) : (
          <AnimatePresence mode="popLayout">
            <motion.div
              key={viewMode}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                viewMode === 'grid'
                  ? 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'
                  : 'flex flex-col gap-3',
              )}
            >
              {filteredProjects.map((proj, idx) => (
                <motion.article
                  key={proj.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.24,
                    delay: 0.07 + idx * 0.035,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{ y: -2 }}
                  className={cn(
                    'group theme-transition flex rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)] hover:shadow-[var(--shadow-hover)]',
                    viewMode === 'grid'
                      ? 'flex-col justify-between gap-4'
                      : 'flex-col gap-4 lg:flex-row lg:items-center lg:justify-between',
                  )}
                >
                  <div
                    className={cn(
                      'flex flex-col gap-3.5',
                      viewMode === 'list' && 'flex-1 lg:flex-row lg:items-center lg:gap-6',
                    )}
                  >
                    {/* Header: Squircle + Name + Live Pill */}
                    <div className="flex items-start justify-between gap-2.5 lg:min-w-[260px]">
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] transition-transform duration-180 ease-[var(--ease-tactile-snap)] group-hover:scale-[1.06]',
                            SQUIRCLE_CLASSES[proj.slotColor],
                          )}
                        >
                          <FolderKanban className="h-5 w-5" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <h2 className="truncate text-[15px] font-semibold text-text-primary">
                            {proj.name}
                          </h2>
                          <p className="line-clamp-1 text-[13px] text-text-secondary">
                            {proj.description}
                          </p>
                        </div>
                      </div>
                      <StatusPill
                        status="published"
                        label={`${proj.activeProdLabel} Live`}
                        pulse
                      />
                    </div>

                    {/* Meta Line + Multi-Segment Completion Bar */}
                    <div className={cn('flex flex-col gap-2.5', viewMode === 'list' && 'flex-1')}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                        <span className="tabular-nums font-medium text-text-secondary">
                          {proj.envCount} Envs | {proj.staticTextCount.toLocaleString()} Keys |{' '}
                          {proj.svgCount} SVGs
                        </span>
                        <span className="tabular-nums font-semibold text-text-primary">
                          {proj.completionPct}%
                        </span>
                      </div>

                      <AppTooltip
                        content={
                          <div className="flex flex-col gap-1">
                            <span className="font-semibold">
                              {proj.name} Translation Coverage
                            </span>
                            <span className="tabular-nums">
                              {proj.segmentBreakdown.publishedPct}% Published •{' '}
                              {proj.segmentBreakdown.approvedPct}% Approved/Review •{' '}
                              {proj.segmentBreakdown.draftPct}% AI Draft
                            </span>
                          </div>
                        }
                      >
                        <div
                          tabIndex={0}
                          aria-label={`${proj.name} coverage: ${proj.segmentBreakdown.publishedPct}% published, ${proj.segmentBreakdown.approvedPct}% approved, ${proj.segmentBreakdown.draftPct}% AI draft`}
                          className="flex h-2 w-full cursor-pointer overflow-hidden rounded-full bg-surface-subtle focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                        >
                          <div
                            className="h-full bg-status-published transition-all duration-300"
                            style={{ width: `${proj.segmentBreakdown.publishedPct}%` }}
                          />
                          <div
                            className="h-full bg-status-approved transition-all duration-300"
                            style={{ width: `${proj.segmentBreakdown.approvedPct}%` }}
                          />
                          <div
                            className="h-full bg-status-draft transition-all duration-300"
                            style={{ width: `${proj.segmentBreakdown.draftPct}%` }}
                          />
                        </div>
                      </AppTooltip>

                      <p className="text-[12px] text-text-muted">
                        <span className="tabular-nums font-medium text-text-secondary">
                          {proj.localeCount} locales
                        </span>{' '}
                        • <span className="font-mono">en-US</span> base
                      </p>
                    </div>
                  </div>

                  {/* Footer: Contributors + Duplicate + Open Project */}
                  <div
                    className={cn(
                      'flex items-center justify-between gap-2',
                      viewMode === 'grid' && 'border-t border-border-subtle pt-3.5',
                    )}
                  >
                    <div className="flex -space-x-2">
                      {proj.contributors.map((initials) => (
                        <span
                          key={initials}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface bg-secondary text-[10px] font-semibold text-on-primary"
                        >
                          {initials}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      {canDuplicateProject && (
                        <AppTooltip content={`Duplicate ${proj.name}`}>
                          <button
                            type="button"
                            aria-label={`Duplicate ${proj.name}`}
                            onClick={() => setDuplicateTarget(proj)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                          >
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </AppTooltip>
                      )}
                      <PillButton
                        variant="primary"
                        size="sm"
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        onClick={() => {
                          setActiveScope(proj.id, proj.activeProdEnvId)
                          navigate('/containers')
                        }}
                      >
                        Open Project
                      </PillButton>
                    </div>
                  </div>
                </motion.article>
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      {/* Bottom Reviewer-Only LQA Card */}
      {isReviewer && (
        <motion.section
          aria-label="LQA Review Queue Summary"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
        >
          <article className="theme-transition flex flex-col justify-start gap-4 rounded-[20px] border border-border-subtle bg-surface p-5 shadow-[var(--shadow-resting)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-kpi-peach-bg text-kpi-peach-text">
                  <ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="text-[16px] font-semibold text-text-primary">
                    Waiting on Your LQA Review
                  </h2>
                  <p className="text-[12.5px] text-text-secondary">
                    Prioritized Rule QA checks &amp; AI drafts within your scope
                  </p>
                </div>
              </div>
              <span className="tabular-nums rounded-full bg-surface-subtle px-2.5 py-1 text-[11.5px] font-semibold text-text-secondary">
                {totalPendingLqa} queued
              </span>
            </div>

            {!summary || summary.lqaQueue.length === 0 ? (
              <div className="rounded-[14px] bg-surface-subtle p-4 text-[13px] text-text-secondary">
                No LQA items pending in your assigned project scope.
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border-subtle rounded-[14px] border border-border-subtle bg-surface-subtle/40">
                {summary.lqaQueue.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn('h-2 w-2 shrink-0 rounded-full', DOT_CLASSES[item.projectSlot])}
                          aria-hidden="true"
                        />
                        <span className="truncate font-mono text-[12.5px] font-medium text-text-primary">
                          {item.keyPath}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11.5px] text-text-secondary">
                        <span>{item.projectName}</span>
                        <span aria-hidden="true">•</span>
                        <span className="font-mono">{item.locale}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusPill status={item.ruleQaStatus} label={item.ruleQaLabel} />
                      <PillButton
                        variant="secondary"
                        size="sm"
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        onClick={() => navigate('/lqa-queue')}
                      >
                        Review
                      </PillButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        </motion.section>
      )}

      {/* Reusable Create & Duplicate Project Modals */}
      <ProjectFormModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        mode="create"
      />
      <ProjectFormModal
        open={Boolean(duplicateTarget)}
        onOpenChange={(open) => {
          if (!open) setDuplicateTarget(null)
        }}
        mode="duplicate"
        sourceProject={duplicateTarget}
        onDuplicateJobStarted={(jobId) => setActiveJobId(jobId)}
      />
    </div>
  )
}
