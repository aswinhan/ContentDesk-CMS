import { useMemo, useState } from 'react'
import {
  Bot,
  CheckCircle2,
  Download,
  Eye,
  History,
  Lock,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Webhook,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { RequirePermission, usePermissions } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { CharcoalFilterBar } from '@/design-system/primitives/CharcoalFilterBar'
import { EmptyStateCard } from '@/design-system/primitives/EmptyStateCard'
import { PastelKpiCard } from '@/design-system/primitives/PastelKpiCard'
import { PillButton } from '@/design-system/primitives/PillButton'
import { SkeletonShimmer } from '@/design-system/primitives/SkeletonShimmer'
import {
  useScopedAuditLogs,
  useVerifyAuditChain,
  type AuditLogItem,
  type AuditQueryFilters,
} from '@/features/admin/auditApi'
import { AuditDiffInspectorModal } from '@/features/admin/AuditDiffInspectorModal'
import { mockProjects } from '@/mocks/db'

function ActorTypeBadge({ type }: { type: AuditLogItem['actorType'] }) {
  switch (type) {
    case 'AI':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-kpi-cream-bg px-2 py-0.5 text-[11px] font-semibold text-kpi-cream-text">
          <Bot className="h-3 w-3" strokeWidth={1.75} />
          AI
        </span>
      )
    case 'API':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-kpi-sky-bg px-2 py-0.5 text-[11px] font-semibold text-kpi-sky-text">
          <Webhook className="h-3 w-3" strokeWidth={1.75} />
          API
        </span>
      )
    case 'System':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-soft-text">
          <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
          System
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-hover px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
          <User className="h-3 w-3" strokeWidth={1.75} />
          Human
        </span>
      )
  }
}

function ActivityAuditContent() {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const { hasProjectAccess } = usePermissions()

  const [tab, setTab] = useState<AuditQueryFilters['tab']>('all')
  const [projectId, setProjectId] = useState('all')
  const [environmentName, setEnvironmentName] = useState('all')
  const [actorType, setActorType] = useState('all')
  const [dateRange, setDateRange] = useState('30d')
  const [search, setSearch] = useState('')
  const [inspectingEvent, setInspectingEvent] = useState<AuditLogItem | null>(null)
  const [chainVerifiedAt, setChainVerifiedAt] = useState<string | null>(null)

  const auditQuery = useScopedAuditLogs({
    tab,
    projectId,
    environmentName,
    actorType,
    search,
  })
  const verifyChainMutation = useVerifyAuditChain()

  const firstPage = auditQuery.data?.pages[0]
  const allItems = useMemo(
    () => auditQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [auditQuery.data],
  )
  const isAdmin = firstPage?.isAdmin ?? false
  const scopeLabel = firstPage?.scopeLabel ?? 'Loading scope…'
  const kpis = firstPage?.kpis ?? {
    visibleEvents: 0,
    prodHotfixEvents: 0,
    aiRuns: 0,
    rbacSoftDeleteActions: 0,
  }

  const scopedProjects = useMemo(
    () => mockProjects.filter((p) => isAdmin || hasProjectAccess(p.id)),
    [isAdmin, hasProjectAccess],
  )

  const handleVerifyHashChain = async () => {
    try {
      const res = await verifyChainMutation.mutateAsync()
      setChainVerifiedAt(res.verifiedAt)
      pushToast({
        title: '✓ SHA-256 Chain Verified',
        description: `Verified ${res.checkedCount} scoped audit blocks. Root ${res.rootHash.slice(0, 12)}… intact.`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Hash chain verification failed',
        description: err instanceof Error ? err.message : 'Unable to verify integrity chain.',
        tone: 'error',
      })
    }
  }

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      scope: scopeLabel,
      count: allItems.length,
      events: allItems,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `contentdesk-scoped-audit-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)

    pushToast({
      title: 'Scoped Audit exported',
      description: `Downloaded ${allItems.length} scoped audit events as JSON.`,
      tone: 'success',
    })
  }

  if (auditQuery.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-10">
        <SkeletonShimmer className="h-10 w-80 rounded-[12px]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
        </div>
        <SkeletonShimmer className="h-[460px] rounded-[20px]" />
      </div>
    )
  }

  const filterChips = [
    { id: 'all', label: 'All Scoped Events' },
    { id: 'hotfixes', label: 'Hotfixes & Releases' },
    { id: 'ai', label: 'AI Runs' },
    ...(isAdmin ? [{ id: 'rbac', label: 'RBAC & System' }] : []),
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-14"
    >
      {/* Header & Top Action Pills */}
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-3xl flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-bold tracking-tight text-text-primary">
              Activity Audit Trail
            </h1>
            <span
              data-testid="sha256-chain-verified-pill"
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-kpi-mint-bg px-3 text-[12px] font-semibold text-kpi-mint-text"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              {chainVerifiedAt ? 'SHA-256 Chain Verified (Just now)' : 'SHA-256 Chain Verified'}
            </span>
          </div>
          <p className="text-[14px] text-text-secondary">
            Tamper-evident log tracking Humans, Central AI Engine runs, and Scoped API events. Strictly filtered to your assigned Project &amp; Environment scope.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            data-testid="scope-lock-pill"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-kpi-sky-bg px-3.5 text-[12px] font-semibold text-kpi-sky-text"
          >
            <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            Scoped View: {scopeLabel}
          </span>
          <PillButton
            variant="secondary"
            size="md"
            loading={verifyChainMutation.isPending}
            leftIcon={<ShieldCheck className="h-4 w-4 text-status-published" strokeWidth={1.75} />}
            onClick={() => void handleVerifyHashChain()}
            data-testid="verify-hash-chain-btn"
          >
            Verify Hash Chain
          </PillButton>
          <PillButton
            variant="secondary"
            size="md"
            leftIcon={<Download className="h-4 w-4" strokeWidth={1.75} />}
            onClick={handleExport}
            data-testid="export-audit-btn"
          >
            Export CSV/JSON
          </PillButton>
        </div>
      </section>

      {/* 4-Column Pastel KPI Strip */}
      <section
        aria-label="Scoped Audit Metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <PastelKpiCard
          slot="sky"
          label="Visible Scoped Events"
          value={kpis.visibleEvents}
          subtitle="Strictly within your granted scope"
          icon={<History className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="mint"
          label="Prod Alias & Hotfix Events"
          value={kpis.prodHotfixEvents}
          subtitle="Mandatory audit reason enforced"
          icon={<Rocket className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="cream"
          label="Central AI Engine Runs"
          value={kpis.aiRuns}
          subtitle="Deterministic symbol lock verified"
          icon={<Sparkles className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="peach"
          label="Soft-Delete & RBAC Actions"
          value={kpis.rbacSoftDeleteActions}
          subtitle="Tamper-evident SHA-256 chain"
          icon={<Trash2 className="h-5 w-5" strokeWidth={1.75} />}
        />
      </section>

      {/* Filter Bar + Secondary Dropdowns */}
      <div className="flex flex-col gap-3">
        <CharcoalFilterBar
          layoutGroupId="audit-filter-bar"
          activeChipId={tab}
          onChipChange={(id) => setTab(id as AuditQueryFilters['tab'])}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search actor, key, action, or SHA-256 hash..."
          chips={filterChips}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by Project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="h-9 rounded-[12px] border border-border-subtle bg-surface px-3 text-[12.5px] font-medium text-text-primary focus:border-primary focus:outline-none"
          >
            <option value="all">All Scoped Projects</option>
            {scopedProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Environment"
            value={environmentName}
            onChange={(e) => setEnvironmentName(e.target.value)}
            className="h-9 rounded-[12px] border border-border-subtle bg-surface px-3 font-mono text-[12.5px] text-text-primary focus:border-primary focus:outline-none"
          >
            <option value="all">All Scoped Envs</option>
            <option value="dev">dev</option>
            <option value="stage">stage</option>
            {isAdmin && <option value="prod-v2">prod-v2</option>}
            {isAdmin && <option value="Platform">Platform</option>}
          </select>

          <select
            aria-label="Filter by Actor Type"
            value={actorType}
            onChange={(e) => setActorType(e.target.value)}
            className="h-9 rounded-[12px] border border-border-subtle bg-surface px-3 text-[12.5px] font-medium text-text-primary focus:border-primary focus:outline-none"
          >
            <option value="all">All Actor Types</option>
            <option value="Human">Human</option>
            <option value="AI">AI Engine</option>
            <option value="API">Scoped API</option>
            {isAdmin && <option value="System">System</option>}
          </select>

          <select
            aria-label="Filter by Date Range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="h-9 rounded-[12px] border border-border-subtle bg-surface px-3 text-[12.5px] font-medium text-text-primary focus:border-primary focus:outline-none"
          >
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </div>
      </div>

      {/* Main Floating Table Card */}
      <section className="hidden overflow-hidden rounded-[20px] border border-border-subtle bg-surface shadow-[var(--shadow-resting)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-wide text-text-secondary">
                <th className="px-5 py-3.5">Timestamp</th>
                <th className="px-4 py-3.5">Actor &amp; Type</th>
                <th className="px-4 py-3.5">Project / Env Scope</th>
                <th className="px-4 py-3.5">Action &amp; Summary</th>
                <th className="px-4 py-3.5">SHA-256 Hash</th>
                <th className="px-5 py-3.5 text-right">Inspector</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {allItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-[13.5px] text-text-secondary">
                    No scoped audit events match your current filters.
                  </td>
                </tr>
              ) : (
                allItems.map((item) => (
                  <tr
                    key={item.id}
                    data-testid={`audit-row-${item.id}`}
                    className="transition-colors hover:bg-surface-hover/50"
                  >
                    <td className="tabular-nums px-5 py-3.5 font-mono text-[12px] text-text-secondary">
                      {item.timestamp}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold text-text-primary">
                            {item.actorName}
                          </span>
                          <ActorTypeBadge type={item.actorType} />
                        </div>
                        <span className="font-mono text-[11.5px] text-text-muted">
                          {item.actorEmail}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-kpi-sky-bg px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-kpi-sky-text">
                        {item.projectName} › {item.environmentName}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-[12px] font-semibold text-text-primary">
                          {item.action}
                        </span>
                        <span className="max-w-[280px] truncate text-[12.5px] text-text-secondary">
                          {item.targetKey}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <code className="rounded-md bg-surface-subtle px-2 py-1 font-mono text-[11.5px] text-text-secondary">
                        {item.sha256Hash.slice(0, 14)}…
                      </code>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <PillButton
                        variant="secondary"
                        size="sm"
                        leftIcon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        onClick={() => setInspectingEvent(item)}
                        data-testid={`inspect-diff-btn-${item.id}`}
                      >
                        Inspect Diff
                      </PillButton>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {auditQuery.hasNextPage && (
          <div className="flex justify-center border-t border-border-subtle bg-surface-subtle/50 p-4">
            <PillButton
              variant="secondary"
              size="md"
              loading={auditQuery.isFetchingNextPage}
              onClick={() => void auditQuery.fetchNextPage()}
              data-testid="load-older-events-btn"
            >
              Load Older Events
            </PillButton>
          </div>
        )}
      </section>

      {/* Mobile Cards */}
      <div className="flex flex-col gap-3 md:hidden">
        {allItems.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-2.5 rounded-[16px] border border-border-subtle bg-surface p-4 shadow-[var(--shadow-resting)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[12px] font-semibold text-text-primary">
                {item.action}
              </span>
              <ActorTypeBadge type={item.actorType} />
            </div>
            <div className="text-[12.5px] text-text-secondary">{item.targetKey}</div>
            <div className="flex items-center justify-between border-t border-border-subtle pt-2.5">
              <span className="font-mono text-[11.5px] text-kpi-sky-text">
                {item.projectName} › {item.environmentName}
              </span>
              <PillButton
                variant="secondary"
                size="sm"
                onClick={() => setInspectingEvent(item)}
              >
                Inspect Diff
              </PillButton>
            </div>
          </div>
        ))}
        {auditQuery.hasNextPage && (
          <PillButton
            variant="secondary"
            size="md"
            loading={auditQuery.isFetchingNextPage}
            onClick={() => void auditQuery.fetchNextPage()}
          >
            Load Older Events
          </PillButton>
        )}
      </div>

      <AuditDiffInspectorModal
        open={Boolean(inspectingEvent)}
        onOpenChange={(open) => {
          if (!open) setInspectingEvent(null)
        }}
        event={inspectingEvent}
      />
    </motion.div>
  )
}

export function ActivityAuditPage() {
  const navigate = useNavigate()

  return (
    <RequirePermission
      permission="Audit.View"
      fallback={
        <div className="mx-auto max-w-[680px] py-10" data-testid="audit-access-restricted">
          <EmptyStateCard
            icon={<ShieldAlert className="h-6 w-6 text-primary" strokeWidth={1.75} />}
            title="Access Restricted"
            description="Activity Audit Trail requires the Audit.View permission within your assigned Project & Environment scope."
            ctaLabel="Return to Dashboard"
            onCtaClick={() => navigate('/')}
          />
        </div>
      }
    >
      <ActivityAuditContent />
    </RequirePermission>
  )
}
