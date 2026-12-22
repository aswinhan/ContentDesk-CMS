import { useCallback, useEffect, useMemo, useState } from 'react'
import { flexRender } from '@tanstack/react-table'
import {
  getCoreRowModel,
  legacyCreateColumnHelper,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy'
import {
  ClipboardCheck,
  FolderOpen,
  Layers,
  Lock,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useNavigate, useParams } from 'react-router'
import { RequireScope, usePermissions } from '@/core/auth/AuthProvider'
import { Permission } from '@/core/auth/permissions'
import { useAsyncJobTracker } from '@/core/jobs/useAsyncJobTracker'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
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
import { CloneEnvironmentModal } from '@/features/environments/CloneEnvironmentModal'
import {
  useProjectEnvironments,
  type EnvironmentRecord,
} from '@/features/environments/environmentsApi'
import { PreFlightProdSwitchModal } from '@/features/environments/PreFlightProdSwitchModal'
import { mockProjects } from '@/mocks/db'

const columnHelper = legacyCreateColumnHelper<EnvironmentRecord>()

function EnvironmentStatusPill({ env }: { env: EnvironmentRecord }) {
  switch (env.statusKind) {
    case 'active_prod':
      return <StatusPill status="published" label="Live" pulse />
    case 'ready_release':
      return <StatusPill status="ai_draft" label="Ready for Release" />
    case 'active_dev':
      return <StatusPill status="approved" label="Active Dev" />
    default:
      return <StatusPill status="fallback" label="Rollback Target" />
  }
}

function EnvironmentsContent({ projectId }: { projectId: string }) {
  const navigate = useNavigate()
  const { hasPermission } = usePermissions()
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const cloneModalOpen = useUiShellStore((s) => s.cloneEnvironmentModalOpen)
  const setCloneModalOpen = useUiShellStore((s) => s.setCloneEnvironmentModalOpen)

  const canClone = hasPermission(Permission.ENV_CLONE)
  const canSwitchProd = hasPermission(Permission.ENV_SWITCH_PROD)
  const canRollbackProd = hasPermission(Permission.ENV_ROLLBACK_PROD)

  const [filterChip, setFilterChip] = useState('all')
  const [search, setSearch] = useState('')
  const [cloneSourceId, setCloneSourceId] = useState<string | null>(null)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  const [switchModalState, setSwitchModalState] = useState<{
    mode: 'promote' | 'rollback'
    targetEnv: EnvironmentRecord
  } | null>(null)

  useAsyncJobTracker(activeJobId)

  const envsQuery = useProjectEnvironments(projectId)
  const environments = useMemo(() => envsQuery.data ?? [], [envsQuery.data])

  const project = mockProjects.find((p) => p.id === projectId)
  const projectName = project?.name ?? projectId

  const activeProdEnv = environments.find((e) => e.isActiveProduction) ?? null
  const stageEnv = environments.find((e) => e.name === 'stage') ?? null
  const totalErrors = environments.reduce((acc, e) => acc + e.pendingChecksErrors, 0)

  const counts = useMemo(() => {
    const activeProd = environments.filter((e) => e.isActiveProduction).length
    const stagingDev = environments.filter(
      (e) => e.statusKind === 'ready_release' || e.statusKind === 'active_dev',
    ).length
    const archived = environments.filter((e) => e.statusKind === 'rollback_target').length
    return { all: environments.length, activeProd, stagingDev, archived }
  }, [environments])

  const filteredEnvs = useMemo(() => {
    return environments.filter((e) => {
      if (filterChip === 'prod' && !e.isActiveProduction) return false
      if (
        filterChip === 'staging_dev' &&
        e.statusKind !== 'ready_release' &&
        e.statusKind !== 'active_dev'
      ) {
        return false
      }
      if (filterChip === 'archived' && e.statusKind !== 'rollback_target') return false
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          e.name.toLowerCase().includes(q) ||
          e.clonedFrom.toLowerCase().includes(q) ||
          e.statusLabel.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [environments, filterChip, search])

  const openCloneFor = useCallback(
    (sourceEnvId: string | null) => {
      setCloneSourceId(sourceEnvId)
      setCloneModalOpen(true)
    },
    [setCloneModalOpen],
  )

  const columns = useMemo<LegacyColumnDef<EnvironmentRecord, unknown>[]>(
    () => [
      columnHelper.accessor('name', {
        header: 'ENVIRONMENT NAME',
        cell: (info) => {
          const env = info.row.original
          return (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13.5px] font-bold text-text-primary">
                {env.name}
              </span>
              {env.isActiveProduction && (
                <>
                  <StatusPill status="published" label="Active Production" pulse />
                  <span className="inline-flex items-center rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-semibold text-brand-soft-text">
                    Admin/Manager Hotfix Allowed
                  </span>
                </>
              )}
            </div>
          )
        },
      }) as LegacyColumnDef<EnvironmentRecord, unknown>,
      columnHelper.accessor('clonedFrom', {
        header: 'SOURCE / CLONED FROM',
        cell: (info) => (
          <span className="text-[13px] text-text-secondary">{info.getValue()}</span>
        ),
      }) as LegacyColumnDef<EnvironmentRecord, unknown>,
      columnHelper.accessor('containerCount', {
        header: 'CONTAINERS',
        cell: (info) => (
          <span className="tabular-nums text-[13px] font-semibold text-text-primary">
            {info.getValue()}
          </span>
        ),
      }) as LegacyColumnDef<EnvironmentRecord, unknown>,
      columnHelper.display({
        id: 'keysAndSvgs',
        header: 'KEYS & SVGS',
        cell: (info) => {
          const env = info.row.original
          return (
            <span className="tabular-nums font-mono text-[12.5px] text-text-primary">
              {env.keyCount.toLocaleString()} / {env.svgCount}
            </span>
          )
        },
      }),
      columnHelper.display({
        id: 'status',
        header: 'STATUS',
        cell: (info) => <EnvironmentStatusPill env={info.row.original} />,
      }),
      columnHelper.display({
        id: 'actions',
        header: 'ACTIONS',
        cell: (info) => {
          const env = info.row.original
          return (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <AppTooltip content="Open Containers">
                <button
                  type="button"
                  aria-label={`Open Containers for ${env.name}`}
                  onClick={() => {
                    setActiveScope(projectId, env.id)
                    navigate('/containers')
                  }}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                >
                  <FolderOpen className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </AppTooltip>

              {env.statusKind === 'ready_release' && canSwitchProd && (
                <button
                  type="button"
                  onClick={() => setSwitchModalState({ mode: 'promote', targetEnv: env })}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-primary bg-surface px-3 text-[12px] font-semibold text-primary transition-colors hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                >
                  Set as Active Prod
                </button>
              )}

              {env.statusKind === 'rollback_target' && canRollbackProd && (
                <PillButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  onClick={() => setSwitchModalState({ mode: 'rollback', targetEnv: env })}
                >
                  Rollback to {env.name}
                </PillButton>
              )}
            </div>
          )
        },
      }),
    ],
    [canClone, canRollbackProd, canSwitchProd, navigate, openCloneFor, projectId, setActiveScope],
  )

  const table = useLegacyTable({
    data: filteredEnvs,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  if (envsQuery.isLoading) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading environments">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <div className="cd-skeleton h-8 w-56 rounded-[10px]" />
            <div className="cd-skeleton h-4 w-96 rounded-full" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="cd-skeleton h-10 w-36 rounded-full" />
            <div className="cd-skeleton h-10 w-44 rounded-full" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonShimmer variant="kpi" />
          <SkeletonShimmer variant="kpi" />
          <SkeletonShimmer variant="kpi" />
          <SkeletonShimmer variant="kpi" />
        </div>

        <div className="rounded-[20px] border border-border-subtle bg-surface p-6">
          <SkeletonShimmer variant="table-row" />
          <SkeletonShimmer variant="table-row" />
          <SkeletonShimmer variant="table-row" />
          <SkeletonShimmer variant="table-row" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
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
              Environments
            </h1>
            {activeProdEnv && (
              <span className="inline-flex items-center gap-2 rounded-full bg-kpi-mint-bg px-3 py-1 text-[12px] font-semibold text-kpi-mint-text">
                <span className="h-2 w-2 rounded-full bg-status-published" aria-hidden="true" />
                <span>
                  Active Production →{' '}
                  <span className="font-mono font-bold">{activeProdEnv.name}</span>
                </span>
              </span>
            )}
          </div>
          <p className="max-w-3xl text-[13px] text-text-secondary">
            Isolate work in Dev and Stage, clone into uniquely named versioned releases, and switch
            the Active Production alias with zero downtime.
          </p>
        </div>

        {canClone && (
          <div className="flex flex-wrap items-center gap-2.5">
            <PillButton
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => openCloneFor(stageEnv?.id ?? environments[0]?.id ?? null)}
            >
              Create / Clone Environment
            </PillButton>
          </div>
        )}
      </motion.section>

      {/* 4-Column Soft Pastel KPI Strip */}
      <motion.section
        aria-label="Environment KPIs"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.035, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <PastelKpiCard
          slot="sky"
          label="Visible Environments"
          value={environments.length}
          subtitle={`${projectName} • Scoped access`}
          icon={<Layers className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="mint"
          label="Active Production Alias"
          value={activeProdEnv?.name ?? '—'}
          subtitle="Zero-downtime live pointer"
          icon={<ShieldCheck className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="cream"
          label="Total Content in Stage"
          value={stageEnv ? stageEnv.keyCount.toLocaleString() : '—'}
          subtitle={stageEnv ? `${stageEnv.svgCount} SVGs • ${stageEnv.containerCount} containers` : 'No stage env in scope'}
          icon={<Package className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="peach"
          label="Pending Release Checks"
          value={`${totalErrors} Errors`}
          subtitle="Rule QA & symbol lock verified"
          icon={<ClipboardCheck className="h-5 w-5" strokeWidth={1.75} />}
        />
      </motion.section>

      {/* Main Floating Table Card */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
        className="theme-transition flex flex-col gap-5 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
      >
        <CharcoalFilterBar
          layoutGroupId="environments-filter"
          chips={[
            { id: 'all', label: 'All', count: counts.all },
            { id: 'prod', label: 'Active Prod', count: counts.activeProd },
            { id: 'staging_dev', label: 'Staging & Dev', count: counts.stagingDev },
            { id: 'archived', label: 'Archived Versions', count: counts.archived },
          ]}
          activeChipId={filterChip}
          onChipChange={setFilterChip}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Filter environments..."
        />

        {filteredEnvs.length === 0 ? (
          <EmptyStateCard
            icon={<Layers className="h-6 w-6" strokeWidth={1.75} />}
            title="No matching environments"
            description="Adjust your filter chips or search query to view environments in this project."
            ctaLabel="Reset Filters"
            onCtaClick={() => {
              setFilterChip('all')
              setSearch('')
            }}
          />
        ) : (
          <>
            {/* Desktop TanStack Table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id} className="border-b border-border-subtle">
                      {headerGroup.headers.map((header) => (
                        <th
                          key={header.id}
                          className={cn(
                            'pb-3 text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted',
                            header.id === 'actions' && 'text-right',
                          )}
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {table.getRowModel().rows.map((row) => (
                    <motion.tr
                      key={row.original.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="h-[54px] transition-colors hover:bg-surface-hover/55"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={cn(
                            'py-2.5 pr-4 align-middle',
                            cell.column.id === 'actions' && 'pr-0 text-right',
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards (< 768px) */}
            <div className="flex flex-col gap-3 md:hidden">
              {filteredEnvs.map((env) => (
                <div
                  key={env.id}
                  className="flex flex-col gap-3 rounded-[16px] border border-border-subtle bg-surface-subtle/50 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-[14px] font-bold text-text-primary">
                        {env.name}
                      </span>
                      <span className="text-[12px] text-text-secondary">{env.clonedFrom}</span>
                    </div>
                    <EnvironmentStatusPill env={env} />
                  </div>

                  {env.isActiveProduction && (
                    <span className="inline-flex w-fit items-center rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-soft-text">
                      Admin/Manager Hotfix Allowed
                    </span>
                  )}

                  <div className="grid grid-cols-2 gap-2 rounded-[12px] bg-surface p-2.5 text-[12px]">
                    <div>
                      <span className="text-text-muted">Containers</span>
                      <p className="tabular-nums font-semibold text-text-primary">
                        {env.containerCount}
                      </p>
                    </div>
                    <div>
                      <span className="text-text-muted">Keys / SVGs</span>
                      <p className="tabular-nums font-mono font-semibold text-text-primary">
                        {env.keyCount.toLocaleString()} / {env.svgCount}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <AppTooltip content="Open Containers">
                      <button
                        type="button"
                        aria-label={`Open Containers for ${env.name}`}
                        onClick={() => {
                          setActiveScope(projectId, env.id)
                          navigate('/containers')
                        }}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                      >
                        <FolderOpen className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </AppTooltip>
                    {env.statusKind === 'ready_release' && canSwitchProd && (
                      <button
                        type="button"
                        onClick={() => setSwitchModalState({ mode: 'promote', targetEnv: env })}
                        className="inline-flex h-8 cursor-pointer items-center rounded-full border border-primary bg-surface px-3 text-[12px] font-semibold text-primary"
                      >
                        Set as Active Prod
                      </button>
                    )}
                    {env.statusKind === 'rollback_target' && canRollbackProd && (
                      <PillButton
                        variant="secondary"
                        size="sm"
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        onClick={() => setSwitchModalState({ mode: 'rollback', targetEnv: env })}
                      >
                        Rollback to {env.name}
                      </PillButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </motion.section>

      {/* Reusable Clone Environment Modal */}
      <CloneEnvironmentModal
        open={cloneModalOpen}
        onOpenChange={setCloneModalOpen}
        projectId={projectId}
        projectName={projectName}
        environments={environments}
        defaultSourceEnvId={cloneSourceId}
        onJobStarted={(jobId) => setActiveJobId(jobId)}
      />

      {/* Shared PreFlight Prod Switch Modal */}
      <PreFlightProdSwitchModal
        open={Boolean(switchModalState)}
        onOpenChange={(open) => {
          if (!open) setSwitchModalState(null)
        }}
        projectId={projectId}
        projectName={projectName}
        mode={switchModalState?.mode ?? 'promote'}
        currentProdEnv={activeProdEnv}
        targetEnv={switchModalState?.targetEnv ?? null}
      />
    </div>
  )
}

export function EnvironmentsPage() {
  const { projectId: paramProjectId } = useParams<{ projectId?: string }>()
  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const { hasProjectAccess } = usePermissions()
  const navigate = useNavigate()

  const projectId = paramProjectId ?? activeProjectId

  useEffect(() => {
    if (paramProjectId && hasProjectAccess(paramProjectId) && paramProjectId !== activeProjectId) {
      const firstEnv = ''
      setActiveScope(paramProjectId, firstEnv)
    }
  }, [paramProjectId, activeProjectId, hasProjectAccess, setActiveScope])

  return (
    <RequireScope
      projectId={projectId}
      fallback={
        <EmptyStateCard
          icon={<Lock className="h-6 w-6" strokeWidth={1.75} />}
          title="Project Outside Your RBAC Scope"
          description="You do not have permission to view environments for this project. Return to your assigned workspace dashboard."
          ctaLabel="Back to Dashboard"
          onCtaClick={() => navigate('/')}
        />
      }
    >
      <EnvironmentsContent projectId={projectId} />
    </RequireScope>
  )
}
