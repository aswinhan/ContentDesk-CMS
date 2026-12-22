import { useEffect, useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Lock,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { RequirePermission, usePermissions } from '@/core/auth/AuthProvider'
import { runDeterministicRuleQa } from '@/core/qa/deterministicRuleQa'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import {
  CharcoalFilterBar,
  EmptyStateCard,
  PastelKpiCard,
  PillButton,
  ProtectedTokenText,
  SideBySideDiff,
  SkeletonShimmer,
  StatusPill,
} from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  useApproveAllPassingLqa,
  useApproveLqaItem,
  useLqaQueue,
  useRejectLqaItem,
  useSaveLqaEdit,
  type LqaQueueItemRecord,
} from '@/features/lqa/lqaApi'
import { mockProjects, mockTargetLocales12 } from '@/mocks/db'

function LqaReviewCard({
  item,
  expanded,
  onToggleExpand,
}: {
  item: LqaQueueItemRecord
  expanded: boolean
  onToggleExpand: () => void
}) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const approveMutation = useApproveLqaItem()
  const rejectMutation = useRejectLqaItem()
  const saveEditMutation = useSaveLqaEdit()

  const [draftText, setDraftText] = useState(item.targetText)
  const [debouncedDraft, setDebouncedDraft] = useState(item.targetText)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectOpen, setRejectOpen] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedDraft(draftText)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [draftText])

  const violations = useMemo(
    () =>
      runDeterministicRuleQa({
        sourceText: item.sourceText,
        targetText: debouncedDraft,
        maxLength: item.maxLength,
      }),
    [item.sourceText, debouncedDraft, item.maxLength],
  )

  const blockingErrors = violations.filter((v) => v.severity === 'error')
  const warnings = violations.filter((v) => v.severity === 'warning')
  const hasBlockingError = blockingErrors.length > 0
  const charCount = draftText.length
  const overBy = charCount - item.maxLength

  const scoreTone =
    item.confidence >= 90
      ? 'bg-kpi-mint-bg text-kpi-mint-text'
      : item.confidence >= 80
        ? 'bg-kpi-cream-bg text-kpi-cream-text'
        : 'bg-kpi-peach-bg text-kpi-peach-text'

  const handleApplyFix = () => {
    if (!item.suggestedFix) return
    setDraftText(item.suggestedFix)
    setDebouncedDraft(item.suggestedFix)
  }

  const handleSaveEdit = async () => {
    try {
      await saveEditMutation.mutateAsync({ itemId: item.id, targetText: draftText })
      pushToast({
        title: 'Segment edit saved',
        description: `${item.keyPath} [${item.locale}] updated.`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save segment edit.',
        tone: 'error',
      })
    }
  }

  const handleApprove = async () => {
    if (hasBlockingError) return
    try {
      await approveMutation.mutateAsync({ itemId: item.id, targetText: draftText })
      pushToast({
        title: 'Approved & indexed into Translation Memory',
        description: `${item.keyPath} [${item.locale}] cleared LQA gate.`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Approval failed',
        description: err instanceof Error ? err.message : 'Unable to approve segment.',
        tone: 'error',
      })
    }
  }

  const handleReject = async () => {
    const trimmed = rejectReason.trim()
    if (!trimmed) return
    try {
      await rejectMutation.mutateAsync({ itemId: item.id, reason: trimmed })
      setRejectOpen(false)
      setRejectReason('')
      pushToast({
        title: 'Rejected & flagged for re-translation',
        description: `${item.keyPath} [${item.locale}] logged to audit trail.`,
        tone: 'warning',
      })
    } catch (err) {
      pushToast({
        title: 'Reject failed',
        description: err instanceof Error ? err.message : 'Unable to reject segment.',
        tone: 'error',
      })
    }
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      data-testid={`lqa-card-${item.id}`}
      className={cn(
        'overflow-hidden rounded-[16px] border border-border-subtle bg-surface p-4 shadow-[var(--shadow-resting)] transition-colors',
        hasBlockingError && 'border-l-4 border-l-primary',
      )}
    >
      {/* Card Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-text-secondary">
            <span className="font-semibold text-text-primary">{item.projectName}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono">{item.environmentName}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono">{item.containerSlug}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[13.5px] font-bold text-text-primary">
              {item.keyPath}
            </span>
            <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-text-primary">
              {item.locale}
            </span>
            <span className={cn('tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold', scoreTone)}>
              Score: {item.confidence} / 100
            </span>

            {item.category === 'outdated' && (
              <StatusPill status="outdated" label="Outdated Delta" />
            )}

            {hasBlockingError ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-soft-text">
                <ShieldAlert className="h-3 w-3 text-primary" strokeWidth={2} />
                {blockingErrors.map((e) => e.token ?? e.code).join(', ')} Broken
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-0.5 text-[11px] font-semibold text-kpi-mint-text">
                <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                Rule QA Passing
              </span>
            )}

            {warnings.length > 0 && (
              <span className="tabular-nums rounded-full bg-kpi-cream-bg px-2.5 py-0.5 text-[11px] font-semibold text-kpi-cream-text">
                +{overBy} Chars Over Limit
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!expanded && (
            <>
              <PillButton variant="secondary" size="sm" onClick={onToggleExpand}>
                {item.category === 'outdated' ? 'Inspect Diff' : 'Edit'}
              </PillButton>
              {!hasBlockingError && (
                <PillButton
                  variant="primary"
                  size="sm"
                  onClick={() => void handleApprove()}
                  disabled={approveMutation.isPending}
                >
                  ✓ Approve
                </PillButton>
              )}
            </>
          )}
          <button
            type="button"
            aria-label={expanded ? `Collapse ${item.keyPath}` : `Expand ${item.keyPath}`}
            onClick={onToggleExpand}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface text-text-secondary hover:bg-surface-hover hover:text-text-primary"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Compact Preview when collapsed */}
      {!expanded && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-[12px] bg-surface-subtle px-3 py-2 text-[12.5px] text-text-secondary">
          <span className="truncate max-w-[46%]">{item.sourceText}</span>
          <span aria-hidden="true" className="text-text-muted">
            →
          </span>
          <span className="truncate max-w-[46%] font-medium text-text-primary">{draftText}</span>
        </div>
      )}

      {/* Expanded Review Stage */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 flex flex-col gap-3.5 overflow-hidden border-t border-border-subtle pt-4"
          >
            {/* Optional Outdated Delta Diff */}
            {item.previousSourceText && (
              <SideBySideDiff
                beforeLabel="Previous en-US"
                afterLabel="Updated en-US"
                beforeText={item.previousSourceText}
                afterText={item.sourceText}
              />
            )}

            {/* Two 14px Comparison Wells */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="flex flex-col gap-1.5 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                  en-US Source
                </span>
                <div className="text-[13.5px] leading-[1.6] text-text-primary">
                  <ProtectedTokenText text={item.sourceText} />
                </div>
              </div>

              <div className="flex flex-col gap-1.5 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Editable Target ({item.locale})
                  </span>
                  <span
                    className={cn(
                      'tabular-nums font-mono text-[11px] font-semibold',
                      overBy > 0 ? 'text-brand-soft-text' : 'text-kpi-mint-text',
                    )}
                  >
                    {charCount} / {item.maxLength} chars
                  </span>
                </div>
                <textarea
                  aria-label={`Edit ${item.locale} for ${item.keyPath}`}
                  rows={2}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  className="w-full resize-none rounded-[10px] border border-border-subtle bg-surface px-3 py-2 text-[13px] leading-[1.55] text-text-primary focus:border-border-strong focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>
            </div>

            {/* Cream AI Critique & 1-Click Fix Box */}
            {item.aiCritique && item.suggestedFix && hasBlockingError && (
              <div className="flex flex-col justify-between gap-3 rounded-[14px] bg-kpi-cream-bg p-3.5 text-kpi-cream-text sm:flex-row sm:items-center">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <div className="text-[12.5px]">
                    <p className="font-semibold">{item.aiCritique}</p>
                    <p className="mt-1 font-mono text-[12px] opacity-90">
                      Suggested Fix: {item.suggestedFix}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleApplyFix}
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-chip-active-bg px-3.5 text-[12px] font-semibold text-chip-active-text transition-transform active:scale-[0.97]"
                >
                  <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Apply 1-Click Fix</span>
                </button>
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Popover.Root open={rejectOpen} onOpenChange={setRejectOpen}>
                <Popover.Trigger asChild>
                  <PillButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<Flag className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />}
                  >
                    Reject & Flag
                  </PillButton>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="start"
                    sideOffset={6}
                    className="z-50 w-72 rounded-[16px] border border-border-subtle bg-surface-elevated p-3 shadow-[var(--shadow-floating)]"
                  >
                    <p className="mb-2 text-[12.5px] font-semibold text-text-primary">
                      Rejection Reason <span className="text-primary">*</span>
                    </p>
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Explain why this segment needs re-translation..."
                      className="w-full resize-none rounded-[10px] border border-border-subtle bg-surface-subtle p-2.5 text-[12.5px] text-text-primary focus:border-border-strong focus:outline-none"
                    />
                    <div className="mt-2.5 flex justify-end gap-2">
                      <PillButton
                        variant="secondary"
                        size="sm"
                        onClick={() => setRejectOpen(false)}
                      >
                        Cancel
                      </PillButton>
                      <PillButton
                        variant="primary"
                        size="sm"
                        disabled={!rejectReason.trim() || rejectMutation.isPending}
                        onClick={() => void handleReject()}
                      >
                        Confirm Reject
                      </PillButton>
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>

              <div className="flex items-center gap-2">
                <PillButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<Save className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  onClick={() => void handleSaveEdit()}
                  disabled={saveEditMutation.isPending}
                >
                  Save Edit
                </PillButton>
                <PillButton
                  variant="primary"
                  size="sm"
                  disabled={hasBlockingError || approveMutation.isPending}
                  onClick={() => void handleApprove()}
                >
                  ✓ Approve Segment
                </PillButton>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}

function LqaReviewQueueContent() {
  const { hasProjectAccess } = usePermissions()
  const pushToast = useUiShellStore((s) => s.pushToast)
  const setLqaPendingCount = useUiShellStore((s) => s.setLqaPendingCount)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [projectId, setProjectId] = useState('all')
  const [locale, setLocale] = useState('all')
  const [sort, setSort] = useState('lowest_confidence')
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({})

  const queueQuery = useLqaQueue({ search, filter, projectId, locale, sort })
  const approveAllMutation = useApproveAllPassingLqa()

  const items = queueQuery.data?.items ?? []
  const summary = queueQuery.data?.summary

  useEffect(() => {
    if (summary) {
      setLqaPendingCount(summary.pendingCount)
    }
  }, [summary, setLqaPendingCount])

  const scopedProjects = useMemo(
    () => mockProjects.filter((p) => hasProjectAccess(p.id)),
    [hasProjectAccess],
  )

  const filterChips = [
    { id: 'all', label: 'All Flagged', count: summary?.filterCounts.all ?? 0 },
    { id: 'qa_error', label: 'Rule QA Errors', count: summary?.filterCounts.qa_error ?? 0 },
    { id: 'ai_draft', label: 'AI Drafts', count: summary?.filterCounts.ai_draft ?? 0 },
    { id: 'outdated', label: 'Outdated Deltas', count: summary?.filterCounts.outdated ?? 0 },
  ]

  const handleApproveAllPassing = async () => {
    try {
      const res = await approveAllMutation.mutateAsync()
      pushToast({
        title: `Approved ${res.approvedCount} passing segment${res.approvedCount === 1 ? '' : 's'}`,
        description: 'Indexed into Translation Memory. Blocking Rule QA errors remain in queue.',
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Batch approval failed',
        description: err instanceof Error ? err.message : 'Unable to approve passing segments.',
        tone: 'error',
      })
    }
  }

  return (
    <div className="flex flex-col gap-5 pb-12">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-text-primary">
            LQA Review Queue
          </h1>
          <p className="mt-1 text-[13.5px] text-text-secondary">
            Mandatory human review gate for AI Drafts, Outdated segments, and Rule QA flags before
            Manager/Admin production release.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-9 items-center rounded-full bg-kpi-sky-bg px-3.5 text-[12px] font-semibold text-kpi-sky-text">
            Scoped to your access: {summary?.scopeSummary ?? 'Loading...'}
          </span>

          <PillButton
            variant="primary"
            size="md"
            disabled={(summary?.passingCount ?? 0) === 0 || approveAllMutation.isPending}
            onClick={() => void handleApproveAllPassing()}
          >
            {`Approve All Passing (${summary?.passingCount ?? 0})`}
          </PillButton>
        </div>
      </section>

      {/* 4-Column Pastel KPI Strip */}
      <section
        aria-label="LQA Queue KPIs"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <PastelKpiCard
          slot="peach"
          label="Pending Your Review"
          value={summary?.pendingCount ?? 0}
          subtitle="Scoped to your projects"
          icon={<AlertTriangle className="h-5 w-5" strokeWidth={1.75} />}
        />

        {/* Soft ABB Red Blocking KPI Card */}
        <article className="flex flex-col justify-between gap-3 rounded-[20px] border border-primary/20 bg-brand-soft p-5 text-brand-soft-text shadow-[var(--shadow-resting)]">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[12.5px] font-semibold">Rule QA Errors Blocking</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface text-primary">
              <ShieldAlert className="h-5 w-5" strokeWidth={1.75} />
            </span>
          </div>
          <div>
            <p className="tabular-nums text-[28px] font-bold leading-[1.15] tracking-[-0.025em]">
              {summary?.blockingErrorCount ?? 0}
            </p>
            <p className="mt-1 text-[12px] opacity-90">Must resolve before approval</p>
          </div>
        </article>

        <PastelKpiCard
          slot="cream"
          label="Avg AI Confidence"
          value={`${summary?.avgConfidence ?? 100}%`}
          subtitle="Deterministic QA + TM"
          icon={<Sparkles className="h-5 w-5" strokeWidth={1.75} />}
        />

        <PastelKpiCard
          slot="mint"
          label="Approved Today"
          value={summary?.approvedToday ?? 48}
          subtitle="Indexed to TM"
          icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />}
        />
      </section>

      {/* Main Floating Review Workspace */}
      <section className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)]">
        {/* Toolbar */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-[360px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search keys, source, or target text..."
                aria-label="Search LQA queue"
                className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle pr-4 pl-10 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Project Dropdown */}
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Filter by project"
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    <span>
                      Project:{' '}
                      {projectId === 'all'
                        ? 'All Assigned'
                        : scopedProjects.find((p) => p.id === projectId)?.name ?? projectId}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-52 rounded-[16px] border border-border-subtle bg-surface-elevated p-1.5 shadow-[var(--shadow-floating)]"
                  >
                    <button
                      type="button"
                      onClick={() => setProjectId('all')}
                      className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-1.5 text-[12.5px] font-semibold text-text-primary hover:bg-surface-hover"
                    >
                      <span>All Assigned</span>
                      {projectId === 'all' && <Check className="h-3.5 w-3.5 text-primary" />}
                    </button>
                    {scopedProjects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setProjectId(p.id)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-1.5 text-[12.5px] text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                      >
                        <span>{p.name}</span>
                        {projectId === p.id && <Check className="h-3.5 w-3.5 text-primary" />}
                      </button>
                    ))}
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>

              {/* Locale Dropdown */}
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Filter by locale"
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    <span>Locale: {locale === 'all' ? 'All My Locales' : locale}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-48 rounded-[16px] border border-border-subtle bg-surface-elevated p-1.5 shadow-[var(--shadow-floating)]"
                  >
                    <button
                      type="button"
                      onClick={() => setLocale('all')}
                      className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-1.5 text-[12.5px] font-semibold text-text-primary hover:bg-surface-hover"
                    >
                      <span>All My Locales</span>
                      {locale === 'all' && <Check className="h-3.5 w-3.5 text-primary" />}
                    </button>
                    <div className="max-h-56 overflow-y-auto">
                      {mockTargetLocales12.map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setLocale(loc)}
                          className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-1.5 font-mono text-[12px] text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                        >
                          <span>{loc}</span>
                          {locale === loc && <Check className="h-3.5 w-3.5 text-primary" />}
                        </button>
                      ))}
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>

              {/* Sort Dropdown */}
              <button
                type="button"
                onClick={() =>
                  setSort((s) =>
                    s === 'lowest_confidence' ? 'highest_confidence' : 'lowest_confidence',
                  )
                }
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-text-primary hover:bg-surface-hover"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-text-muted" />
                <span>
                  Sort:{' '}
                  {sort === 'lowest_confidence' ? 'Lowest Confidence' : 'Highest Confidence'}
                </span>
              </button>
            </div>
          </div>

          <CharcoalFilterBar
            chips={filterChips}
            activeChipId={filter}
            onChipChange={setFilter}
            layoutGroupId="lqa-queue-filter"
          />
        </div>

        {/* Queue List */}
        {queueQuery.isLoading ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <SkeletonShimmer className="h-44 w-full rounded-[16px]" />
            <SkeletonShimmer className="h-24 w-full rounded-[16px]" />
            <SkeletonShimmer className="h-24 w-full rounded-[16px]" />
          </div>
        ) : items.length === 0 ? (
          <EmptyStateCard
            icon={<CheckCircle2 className="h-6 w-6 text-kpi-mint-text" strokeWidth={1.75} />}
            title="All Caught Up — 0 flagged segments in your scope"
            description="All AI drafts, outdated deltas, and Rule QA flags in your assigned scope have been reviewed."
          />
        ) : (
          <div className="flex flex-col gap-3">
            <AnimatePresence>
              {items.map((item, idx) => {
                const isExpanded = expandedMap[item.id] ?? idx === 0
                return (
                  <LqaReviewCard
                    key={item.id}
                    item={item}
                    expanded={isExpanded}
                    onToggleExpand={() =>
                      setExpandedMap((prev) => ({ ...prev, [item.id]: !isExpanded }))
                    }
                  />
                )
              })}
            </AnimatePresence>
          </div>
        )}
      </section>
    </div>
  )
}

export function LqaReviewQueuePage() {
  const navigate = useNavigate()
  return (
    <RequirePermission
      permission="lqa.review"
      fallback={
        <EmptyStateCard
          icon={<Lock className="h-6 w-6" strokeWidth={1.75} />}
          title="LQA Review Access Required"
          description="Your role does not include LQA review permissions. Contact your Admin to request Reviewer access."
          ctaLabel="Back to Dashboard"
          onCtaClick={() => navigate('/')}
        />
      }
    >
      <LqaReviewQueueContent />
    </RequirePermission>
  )
}
