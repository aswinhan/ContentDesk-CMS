import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  Image,
  LayoutGrid,
  List,
  Lock,
  Package,
  Plus,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate, useParams } from 'react-router'
import {
  RequireScope,
  useIsActiveProduction,
  usePermissions,
} from '@/core/auth/AuthProvider'
import { useAsyncJobTracker } from '@/core/jobs/useAsyncJobTracker'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import {
  AppTooltip,
  CharcoalFilterBar,
  EmptyStateCard,
  LiveHotfixBanner,
  PastelKpiCard,
  PillButton,
  SkeletonShimmer,
  StatusPill,
} from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import { ContainerFormModal } from '@/features/containers/ContainerFormModal'
import {
  useEnvContainers,
  type ContainerRecord,
} from '@/features/containers/containersApi'
import { mockEnvironments } from '@/mocks/db'

const SQUIRCLE_CLASSES: Record<ContainerRecord['slotColor'], string> = {
  sky: 'bg-kpi-sky-bg text-kpi-sky-text',
  mint: 'bg-kpi-mint-bg text-kpi-mint-text',
  peach: 'bg-kpi-peach-bg text-kpi-peach-text',
  cream: 'bg-kpi-cream-bg text-kpi-cream-text',
}

function ContainersHubContent({ projectId, envId }: { projectId: string; envId: string }) {
  const navigate = useNavigate()
  const { hasPermission } = usePermissions()
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const pushToast = useUiShellStore((s) => s.pushToast)
  const createModalOpen = useUiShellStore((s) => s.createContainerModalOpen)
  const setCreateModalOpen = useUiShellStore((s) => s.setCreateContainerModalOpen)

  const canManageContainers = hasPermission('container.manage')

  const env = mockEnvironments.find((e) => e.id === envId) ?? mockEnvironments[0]!
  const isActiveProd = Boolean(env?.isActiveProduction)
  const { canHotfix } = useIsActiveProduction(isActiveProd)

  const [filterChip, setFilterChip] = useState('all')
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [duplicateTarget, setDuplicateTarget] = useState<ContainerRecord | null>(null)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)

  useAsyncJobTracker(activeJobId)

  const containersQuery = useEnvContainers(projectId, envId)
  const containers = useMemo(() => containersQuery.data ?? [], [containersQuery.data])

  const counts = useMemo(() => {
    const hasPending = containers.filter((c) => c.pendingLqa > 0).length
    const complete = containers.filter((c) => c.completionPct === 100).length
    return { all: containers.length, hasPending, complete }
  }, [containers])

  const filteredContainers = useMemo(() => {
    return containers.filter((c) => {
      if (filterChip === 'pending' && c.pendingLqa === 0) return false
      if (filterChip === 'complete' && c.completionPct < 100) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [containers, filterChip, search])

  const totalStaticText = containers.reduce((acc, c) => acc + c.staticTextCount, 0)
  const totalSvgs = containers.reduce((acc, c) => acc + c.svgCount, 0)
  const totalPendingLqa = containers.reduce((acc, c) => acc + c.pendingLqa, 0)

  const stageEnv = mockEnvironments.find((e) => e.projectId === projectId && e.name === 'stage')

  if (containersQuery.isLoading) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading containers">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <div className="cd-skeleton h-8 w-52 rounded-[10px]" />
            <div className="cd-skeleton h-4 w-80 rounded-full" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="cd-skeleton h-10 w-44 rounded-full" />
            <div className="cd-skeleton h-10 w-40 rounded-full" />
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
          <SkeletonShimmer variant="card" />
          <SkeletonShimmer variant="card" />
          <SkeletonShimmer variant="card" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Live Hotfix Banner when viewing Active Production as Admin/Manager */}
      {isActiveProd && canHotfix && (
        <LiveHotfixBanner
          environmentName={env.name}
          onSwitchToStage={
            stageEnv
              ? () => {
                  setActiveScope(projectId, stageEnv.id)
                  navigate(`/projects/${projectId}/envs/${stageEnv.id}/containers`)
                  pushToast({
                    title: 'Switched to stage',
                    description: `Active scope moved to ${stageEnv.name} for safe authoring.`,
                    tone: 'success',
                  })
                }
              : undefined
          }
        />
      )}

      {/* Header */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-bold leading-[1.25] tracking-[-0.02em] text-text-primary">
              Containers
            </h1>
            {env.isActiveProduction ? (
              <StatusPill status="published" label={`${env.name} • Active Prod`} pulse />
            ) : env.name === 'stage' ? (
              <StatusPill status="ai_draft" label={`${env.name} • Staging`} />
            ) : (
              <StatusPill status="approved" label={`${env.name} • Development`} />
            )}
          </div>
          <p className="text-[13px] text-text-secondary">
            <span className="tabular-nums font-medium text-text-primary">
              {containers.length} containers
            </span>{' '}
            • 12 target locales • <span className="font-mono">en-US</span> mandatory base
          </p>
        </div>

        {canManageContainers && (
          <div className="flex flex-wrap items-center gap-2.5">
            <PillButton
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => setCreateModalOpen(true)}
            >
              Create Container
            </PillButton>
          </div>
        )}
      </motion.section>

      {/* 4-Column Soft Pastel KPI Strip */}
      <motion.section
        aria-label="Containers KPIs"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.035, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <PastelKpiCard
          slot="sky"
          label="Total Containers"
          value={containers.length}
          subtitle={`Inside ${env.name} namespace`}
          icon={<Package className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="mint"
          label="Total StaticText Keys"
          value={totalStaticText.toLocaleString()}
          subtitle="en-US locked • 12 locales"
          icon={<FileText className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="cream"
          label="Localized SVG Images"
          value={totalSvgs.toLocaleString()}
          subtitle="Manual per-locale SVG custody"
          icon={<Image className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="peach"
          label="Needs LQA / Fallback"
          value={totalPendingLqa}
          subtitle="AI drafts & en-US fallback items"
          icon={<ClipboardCheck className="h-5 w-5" strokeWidth={1.75} />}
        />
      </motion.section>

      {/* Filter Bar & Grid/List View Toggle */}
      <section aria-label="Containers List" className="flex flex-col gap-4">
        <CharcoalFilterBar
          layoutGroupId="containers-hub-filter"
          chips={[
            { id: 'all', label: 'All Containers', count: counts.all },
            { id: 'pending', label: 'Has Pending LQA', count: counts.hasPending },
            { id: 'complete', label: '100% Complete', count: counts.complete },
          ]}
          activeChipId={filterChip}
          onChipChange={setFilterChip}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Filter containers..."
          rightSlot={
            <div
              role="group"
              aria-label="Container layout view"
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
                        layoutId="containers-view-mode"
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

        {filteredContainers.length === 0 ? (
          <EmptyStateCard
            icon={<Package className="h-6 w-6" strokeWidth={1.75} />}
            title="No matching containers"
            description="No containers matched your current filter or search query in this environment."
            ctaLabel={canManageContainers ? 'Create Container' : 'Reset Filters'}
            onCtaClick={() => {
              if (canManageContainers) {
                setCreateModalOpen(true)
              } else {
                setFilterChip('all')
                setSearch('')
              }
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
              {filteredContainers.map((ctr, idx) => (
                <motion.article
                  key={ctr.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.24,
                    delay: idx * 0.035,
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
                    {/* Header: 40px Squircle + Slug + Badge */}
                    <div className="flex items-start justify-between gap-2.5 lg:min-w-[270px]">
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] transition-transform duration-180 ease-[var(--ease-tactile-snap)] group-hover:scale-[1.06]',
                            SQUIRCLE_CLASSES[ctr.slotColor],
                          )}
                        >
                          <Box className="h-5 w-5" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <h2 className="truncate font-mono text-[14px] font-bold text-text-primary">
                            {ctr.slug}
                          </h2>
                          <p className="line-clamp-1 text-[12.5px] text-text-secondary">
                            {ctr.description}
                          </p>
                        </div>
                      </div>

                      {ctr.completionPct === 100 && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-0.5 text-[11px] font-semibold text-kpi-mint-text">
                          <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                          <span>100% Published</span>
                        </span>
                      )}
                    </div>

                    {/* Counts & Multi-Segment Completion Bar */}
                    <div className={cn('flex flex-col gap-2', viewMode === 'list' && 'flex-1')}>
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="tabular-nums font-medium text-text-secondary">
                          {ctr.staticTextCount.toLocaleString()} StaticText • {ctr.svgCount} SVGs
                        </span>
                        <span className="tabular-nums font-semibold text-text-primary">
                          {ctr.completionPct}%
                        </span>
                      </div>

                      <AppTooltip
                        content={
                          <div className="flex flex-col gap-1">
                            <span className="font-mono font-semibold">{ctr.slug}</span>
                            <span className="tabular-nums">
                              {ctr.segmentBreakdown.publishedPct}% Published •{' '}
                              {ctr.segmentBreakdown.reviewPct}% Review/Draft •{' '}
                              {ctr.segmentBreakdown.fallbackPct}% en-US Fallback
                            </span>
                          </div>
                        }
                      >
                        <div
                          tabIndex={0}
                          aria-label={`${ctr.slug} completion ${ctr.completionPct}%`}
                          className="flex h-2 w-full cursor-pointer overflow-hidden rounded-full bg-surface-subtle focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                        >
                          <div
                            className="h-full bg-status-published transition-all duration-300"
                            style={{ width: `${ctr.segmentBreakdown.publishedPct}%` }}
                          />
                          <div
                            className="h-full bg-status-draft transition-all duration-300"
                            style={{ width: `${ctr.segmentBreakdown.reviewPct}%` }}
                          />
                          <div
                            className="h-full bg-status-missing transition-all duration-300"
                            style={{ width: `${ctr.segmentBreakdown.fallbackPct}%` }}
                          />
                        </div>
                      </AppTooltip>
                    </div>
                  </div>

                  {/* Footer: Timestamp + Duplicate + Open Container */}
                  <div
                    className={cn(
                      'flex items-center justify-between gap-2',
                      viewMode === 'grid' && 'border-t border-border-subtle pt-3.5',
                    )}
                  >
                    <span className="tabular-nums text-[12px] text-text-muted">
                      {ctr.updatedAt}
                    </span>

                    <div className="flex items-center gap-2">
                      {canManageContainers && (
                        <AppTooltip content="Duplicate Container (unique name required)">
                          <button
                            type="button"
                            aria-label={`Duplicate ${ctr.slug}`}
                            onClick={() => setDuplicateTarget(ctr)}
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
                          setActiveScope(projectId, envId)
                          navigate(
                            ctr.focusType === 'svg'
                              ? '/containers/svg'
                              : `/projects/${projectId}/envs/${envId}/containers/${ctr.id}?tab=text`,
                          )
                        }}
                      >
                        Open Container
                      </PillButton>
                    </div>
                  </div>
                </motion.article>
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      {/* Create & Duplicate Container Modals */}
      <ContainerFormModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        mode="create"
        projectId={projectId}
        envId={envId}
        envName={env.name}
      />
      <ContainerFormModal
        open={Boolean(duplicateTarget)}
        onOpenChange={(open) => {
          if (!open) setDuplicateTarget(null)
        }}
        mode="duplicate"
        projectId={projectId}
        envId={envId}
        envName={env.name}
        sourceContainer={duplicateTarget}
        onDuplicateJobStarted={(jobId) => setActiveJobId(jobId)}
      />
    </div>
  )
}

export function ContainersHubPage() {
  const { projectId: paramProjectId, envId: paramEnvId } = useParams<{
    projectId?: string
    envId?: string
  }>()
  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const activeEnvironmentId = useUiShellStore((s) => s.activeEnvironmentId)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const { hasEnvironmentAccess } = usePermissions()
  const navigate = useNavigate()

  const projectId = paramProjectId ?? activeProjectId
  const envId = paramEnvId ?? activeEnvironmentId

  useEffect(() => {
    if (
      paramProjectId &&
      paramEnvId &&
      hasEnvironmentAccess(paramProjectId, paramEnvId) &&
      (paramProjectId !== activeProjectId || paramEnvId !== activeEnvironmentId)
    ) {
      setActiveScope(paramProjectId, paramEnvId)
    }
  }, [
    paramProjectId,
    paramEnvId,
    activeProjectId,
    activeEnvironmentId,
    hasEnvironmentAccess,
    setActiveScope,
  ])

  return (
    <RequireScope
      projectId={projectId}
      environmentId={envId}
      fallback={
        <EmptyStateCard
          icon={<Lock className="h-6 w-6" strokeWidth={1.75} />}
          title="Environment Outside Your RBAC Scope"
          description="You do not have access to containers in this environment. Return to your assigned workspace dashboard."
          ctaLabel="Back to Dashboard"
          onCtaClick={() => navigate('/')}
        />
      }
    >
      <ContainersHubContent projectId={projectId} envId={envId} />
    </RequireScope>
  )
}
