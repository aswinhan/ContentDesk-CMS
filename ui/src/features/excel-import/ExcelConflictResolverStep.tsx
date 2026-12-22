import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react'
import { motion } from 'motion/react'
import { AppTooltip } from '@/design-system/primitives/AppTooltip'
import { CharcoalFilterBar } from '@/design-system/primitives/CharcoalFilterBar'
import { PillButton } from '@/design-system/primitives/PillButton'
import { SideBySideDiff } from '@/design-system/primitives/SideBySideDiff'
import { cn } from '@/design-system/utils/cn'
import type { ExcelConflictPreview } from '@/features/excel-import/excelImportApi'

export type ConflictDecision = 'pending' | 'keep_db' | 'overwrite'

export interface ExcelConflictResolverStepProps {
  conflicts: ExcelConflictPreview[]
  decisions: Record<string, ConflictDecision>
  newKeysCount: number
  skippedCount: number
  deletedCount: number
  isCommitting: boolean
  onDecisionChange: (conflictId: string, decision: 'keep_db' | 'overwrite') => void
  onBulkDecision: (decision: 'keep_db' | 'overwrite') => void
  onBackToUpload: () => void
  onCancelImport: () => void
  onContinueToFinalIngest: () => void
}

export function ExcelConflictResolverStep({
  conflicts,
  decisions,
  newKeysCount,
  skippedCount,
  deletedCount,
  isCommitting,
  onDecisionChange,
  onBulkDecision,
  onBackToUpload,
  onCancelImport,
  onContinueToFinalIngest,
}: ExcelConflictResolverStepProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'resolved'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [localeFilter, setLocaleFilter] = useState<string>('all')

  const totalCount = conflicts.length
  const pendingCount = useMemo(
    () => conflicts.filter((c) => (decisions[c.id] ?? 'pending') === 'pending').length,
    [conflicts, decisions],
  )
  const resolvedCount = totalCount - pendingCount
  const progressPct = totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 100
  const allResolved = pendingCount === 0 && totalCount > 0

  const uniqueLocales = useMemo(
    () => Array.from(new Set(conflicts.map((c) => c.locale))),
    [conflicts],
  )

  const filteredConflicts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return conflicts.filter((conflict) => {
      const decision = decisions[conflict.id] ?? 'pending'
      if (statusFilter === 'pending' && decision !== 'pending') return false
      if (statusFilter === 'resolved' && decision === 'pending') return false
      if (localeFilter !== 'all' && conflict.locale !== localeFilter) return false
      if (q) {
        const hay = `${conflict.keyPath} ${conflict.locale} ${conflict.existingValue} ${conflict.incomingValue}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [conflicts, decisions, statusFilter, localeFilter, searchQuery])

  return (
    <motion.div
      key="step-2"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      data-testid="excel-step-2-view"
      className="flex flex-col gap-5 pb-28"
    >
      {/* Protection & Bulk Action Card (20px) */}
      <section className="rounded-[20px] border border-border-subtle bg-surface p-5 shadow-[var(--shadow-resting)] sm:p-6">
        <div className="flex items-start gap-3 rounded-[14px] bg-kpi-sky-bg px-4 py-3 text-[13px] font-semibold text-kpi-sky-text">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <p className="tabular-nums">
            Non-Destructive Guarantee Active: {newKeysCount} new keys queued, {skippedCount}{' '}
            unchanged rows skipped, and {deletedCount} existing keys will be deleted.
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <CharcoalFilterBar
            layoutGroupId="excel-conflict-filter"
            chips={[
              { id: 'all', label: 'All Conflicts', count: totalCount },
              { id: 'pending', label: 'Pending', count: pendingCount },
              { id: 'resolved', label: 'Resolved', count: resolvedCount },
            ]}
            activeChipId={statusFilter}
            onChipChange={(id) => setStatusFilter(id as 'all' | 'pending' | 'resolved')}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search key or translation..."
            rightSlot={
              <select
                aria-label="Filter conflicts by locale"
                value={localeFilter}
                onChange={(e) => setLocaleFilter(e.target.value)}
                className="h-9 rounded-full border border-border-subtle bg-surface-subtle px-3.5 font-mono text-[12px] font-semibold text-text-primary focus:border-primary focus:outline-none"
              >
                <option value="all">All Locales</option>
                {uniqueLocales.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
            <span className="text-[12.5px] font-medium text-text-secondary">
              Bulk Conflict Resolution ({totalCount} modified rows)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <PillButton
                variant="secondary"
                size="sm"
                onClick={() => onBulkDecision('keep_db')}
              >
                Keep All Current DB
              </PillButton>
              <PillButton
                variant="red-outline"
                size="sm"
                onClick={() => onBulkDecision('overwrite')}
              >
                Accept All Excel Overwrites
              </PillButton>
            </div>
          </div>
        </div>
      </section>

      {/* Stacked Conflict Cards (20px floating cards) */}
      <div className="flex flex-col gap-4">
        {filteredConflicts.map((conflict, idx) => {
          const decision = decisions[conflict.id] ?? 'pending'
          const incomingLen = conflict.incomingValue.length
          const isOverLimit = incomingLen > conflict.maxLength

          return (
            <motion.article
              key={conflict.id}
              data-testid={`conflict-card-${conflict.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.22,
                delay: idx * 0.035,
                ease: [0.22, 1, 0.36, 1],
              }}
              className={cn(
                'rounded-[20px] border bg-surface p-5 shadow-[var(--shadow-resting)] transition-colors duration-200 sm:p-6',
                decision === 'overwrite'
                  ? 'border-kpi-mint-text/35'
                  : decision === 'keep_db'
                    ? 'border-status-approved/35'
                    : 'border-status-review/40',
              )}
            >
              {/* Card Header */}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="font-mono text-[13.5px] font-bold text-text-primary">
                    {conflict.keyPath}
                  </code>
                  <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-text-secondary">
                    [{conflict.locale}]
                  </span>
                  <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-[11.5px] text-text-secondary tabular-nums">
                    {incomingLen}/{conflict.maxLength} chars
                  </span>

                  {conflict.symbolsVerified.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-0.5 text-[11.5px] font-semibold text-kpi-mint-text">
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Symbols {conflict.symbolsVerified.join(', ')} intact
                    </span>
                  )}

                  {isOverLimit && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-kpi-peach-bg px-2.5 py-0.5 text-[11.5px] font-semibold text-kpi-peach-text tabular-nums">
                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      ⚠ {incomingLen} / {conflict.maxLength} chars — will flag in LQA Review Queue
                      if accepted (Warning)
                    </span>
                  )}
                </div>

                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-3 py-1 text-[11.5px] font-semibold sm:self-center',
                    decision === 'overwrite'
                      ? 'bg-kpi-mint-bg text-kpi-mint-text'
                      : decision === 'keep_db'
                        ? 'bg-kpi-sky-bg text-kpi-sky-text'
                        : 'bg-kpi-peach-bg text-kpi-peach-text',
                  )}
                >
                  {decision === 'overwrite'
                    ? 'Resolved — Overwrite Selected'
                    : decision === 'keep_db'
                      ? 'Resolved — Keep DB Selected'
                      : 'Pending Decision'}
                </span>
              </div>

              {/* Word-level Diff Wells */}
              <SideBySideDiff
                className="mt-4"
                beforeText={conflict.existingValue}
                afterText={conflict.incomingValue}
                beforeLabel={conflict.beforeLabel}
                afterLabel={conflict.afterLabel}
              />

              {/* Per-Card Decision Toggles */}
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  aria-pressed={decision === 'keep_db'}
                  onClick={() => onDecisionChange(conflict.id, 'keep_db')}
                  className={cn(
                    'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[12.5px] font-semibold transition-all duration-150',
                    decision === 'keep_db'
                      ? 'border-status-approved bg-kpi-sky-bg text-kpi-sky-text shadow-[var(--shadow-resting)]'
                      : 'border-border-subtle bg-surface-subtle text-text-secondary hover:bg-surface-hover hover:text-text-primary',
                  )}
                >
                  {decision === 'keep_db' && (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                  )}
                  Keep Current DB
                </button>

                <button
                  type="button"
                  aria-pressed={decision === 'overwrite'}
                  onClick={() => onDecisionChange(conflict.id, 'overwrite')}
                  className={cn(
                    'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[12.5px] font-semibold transition-all duration-150',
                    decision === 'overwrite'
                      ? 'border-kpi-mint-text/40 bg-kpi-mint-bg text-kpi-mint-text shadow-[var(--shadow-resting)]'
                      : 'border-border-subtle bg-surface-subtle text-text-secondary hover:bg-surface-hover hover:text-text-primary',
                  )}
                >
                  {decision === 'overwrite' && (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                  )}
                  Overwrite with Excel
                </button>
              </div>
            </motion.article>
          )
        })}

        {filteredConflicts.length === 0 && (
          <div className="rounded-[20px] border border-border-subtle bg-surface p-8 text-center text-[13.5px] text-text-secondary shadow-[var(--shadow-resting)]">
            No conflicts match the current filter criteria.
          </div>
        )}
      </div>

      {/* Sticky Progress Footer */}
      <div className="sticky bottom-4 z-20 rounded-[20px] border border-border-subtle bg-surface-elevated/95 px-5 py-3.5 shadow-[var(--shadow-floating)] backdrop-blur-md">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <PillButton
              variant="secondary"
              size="sm"
              onClick={onBackToUpload}
              leftIcon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            >
              ← Back to Upload
            </PillButton>
            <PillButton variant="ghost" size="sm" onClick={onCancelImport}>
              Cancel Import
            </PillButton>
          </div>

          {/* Centered Live Pill Progress Bar */}
          <div className="flex min-w-[240px] flex-1 flex-col items-center gap-1.5 px-2">
            <div className="h-2.5 w-full max-w-[340px] overflow-hidden rounded-full bg-surface-subtle">
              <motion.div
                data-testid="conflict-progress-bar"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'h-full rounded-full transition-colors',
                  allResolved ? 'bg-status-published' : 'bg-primary',
                )}
              />
            </div>
            <p
              data-testid="conflict-progress-label"
              className="text-[12px] font-semibold text-text-secondary tabular-nums"
            >
              {resolvedCount} of {totalCount} conflicts resolved • {pendingCount} pending
            </p>
          </div>

          <div className="flex items-center justify-end">
            {!allResolved ? (
              <AppTooltip
                content={`Resolve ${pendingCount} remaining pending conflict${pendingCount === 1 ? '' : 's'} to continue`}
              >
                <span>
                  <PillButton
                    variant="primary"
                    size="md"
                    disabled
                    rightIcon={
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    }
                  >
                    Continue to Final Ingest (Step 3) →
                  </PillButton>
                </span>
              </AppTooltip>
            ) : (
              <PillButton
                variant="primary"
                size="md"
                loading={isCommitting}
                onClick={onContinueToFinalIngest}
                rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              >
                Continue to Final Ingest (Step 3) →
              </PillButton>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
