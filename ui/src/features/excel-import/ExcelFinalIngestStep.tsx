import { AlertTriangle, ArrowLeft, ExternalLink, History, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { PillButton } from '@/design-system/primitives/PillButton'
import { cn } from '@/design-system/utils/cn'
import type { ExcelCommitResponse } from '@/features/excel-import/excelImportApi'

export interface ExcelFinalIngestStepProps {
  isActiveProduction: boolean
  hotfixReason: string
  onHotfixReasonChange: (value: string) => void
  hotfixError: string | null
  isCommitting: boolean
  commitResult: ExcelCommitResponse | null
  onConfirmProdCommit: () => void
  onBackToStep2: () => void
  onReturnToContainer: () => void
  onViewAuditBatch: () => void
}

export function ExcelFinalIngestStep({
  isActiveProduction,
  hotfixReason,
  onHotfixReasonChange,
  hotfixError,
  isCommitting,
  commitResult,
  onConfirmProdCommit,
  onBackToStep2,
  onReturnToContainer,
  onViewAuditBatch,
}: ExcelFinalIngestStepProps) {
  // Active Production Gate before final commit
  if (isActiveProduction && !commitResult) {
    return (
      <motion.section
        key="step-3-prod-gate"
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -24 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        data-testid="excel-step-3-prod-gate"
        className="rounded-[20px] border border-primary/30 bg-surface p-6 shadow-[var(--shadow-resting)]"
      >
        <div className="flex items-start gap-3 rounded-[14px] bg-brand-soft px-4 py-3 text-brand-soft-text">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <p className="text-[14px] font-bold">Active Production Direct Ingest Guardrail</p>
            <p className="mt-0.5 text-[12.5px]">
              You are importing directly into an Active Production environment. A mandatory hotfix
              reason is required for the SHA-256 audit log before committing.
            </p>
          </div>
        </div>

        <label className="mt-5 flex flex-col gap-2">
          <span className="text-[12.5px] font-semibold text-text-primary">
            Hotfix Reason (Required for Active Production)
          </span>
          <input
            type="text"
            aria-label="Hotfix Reason"
            value={hotfixReason}
            onChange={(e) => onHotfixReasonChange(e.target.value)}
            placeholder="e.g., Q4 Drive Sizing urgent compliance terminology update"
            className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 text-[13.5px] text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none"
          />
        </label>

        {hotfixError && (
          <p role="alert" className="mt-2 text-[12.5px] font-semibold text-error">
            {hotfixError}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <PillButton
            variant="secondary"
            size="md"
            onClick={onBackToStep2}
            leftIcon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          >
            ← Back to Conflict Resolver
          </PillButton>
          <PillButton
            variant="primary"
            size="md"
            loading={isCommitting}
            disabled={hotfixReason.trim().length < 5}
            onClick={onConfirmProdCommit}
          >
            Confirm Active Production Ingest
          </PillButton>
        </div>
      </motion.section>
    )
  }

  if (!commitResult) return null

  const summaryTiles = [
    {
      id: 'inserted',
      value: `+${commitResult.insertedCount}`,
      label: 'Inserted',
      toneClass: 'bg-kpi-mint-bg text-kpi-mint-text',
    },
    {
      id: 'skipped',
      value: `${commitResult.skippedCount}`,
      label: 'Skipped',
      toneClass: 'bg-surface-subtle text-text-primary',
    },
    {
      id: 'conflicts',
      value: `${commitResult.overwrittenCount} / ${commitResult.keptDbCount}`,
      label: `${commitResult.overwrittenCount} Overwritten / ${commitResult.keptDbCount} Kept DB`,
      toneClass: 'bg-kpi-peach-bg text-kpi-peach-text',
    },
    {
      id: 'deleted',
      value: `${commitResult.deletedCount}`,
      label: 'Deleted',
      toneClass: 'bg-kpi-sky-bg text-kpi-sky-text',
    },
  ]

  return (
    <motion.section
      key="step-3-complete"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      data-testid="excel-step-3-view"
      className="rounded-[20px] border border-kpi-mint-text/25 bg-surface p-6 shadow-[var(--shadow-resting)] sm:p-8"
    >
      {/* Celebratory Mint Completion Header */}
      <div className="flex flex-col items-center rounded-[16px] bg-kpi-mint-bg/65 px-6 py-7 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-kpi-mint-tile shadow-[var(--shadow-resting)]">
          <svg
            viewBox="0 0 36 36"
            className="h-9 w-9 text-kpi-mint-text"
            fill="none"
            aria-hidden="true"
          >
            <motion.circle
              cx="18"
              cy="18"
              r="15"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeOpacity="0.25"
            />
            <motion.path
              d="M11 18.5L15.8 23.2L25.5 13.5"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        </div>

        <h2 className="mt-4 text-[20px] font-bold tracking-[-0.02em] text-text-primary">
          Excel Import Completed Successfully
        </h2>
        <p className="mt-1 text-[13.5px] text-text-secondary">
          All additive StaticText keys and conflict resolutions have been safely committed.
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-surface px-3 py-1 font-mono text-[12px] font-semibold text-text-primary shadow-[var(--shadow-resting)]">
            Batch ID: {commitResult.batchId}
          </span>
          {isActiveProduction && hotfixReason.trim() && (
            <span className="rounded-full bg-brand-soft px-3 py-1 text-[12px] font-semibold text-brand-soft-text">
              Hotfix: {hotfixReason.trim()}
            </span>
          )}
        </div>
      </div>

      {/* 4 Summary Tiles */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {summaryTiles.map((tile, idx) => (
          <motion.div
            key={tile.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.22,
              delay: idx * 0.035,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={cn(
              'rounded-[14px] px-4 py-3.5 shadow-[var(--shadow-resting)]',
              tile.toneClass,
            )}
          >
            <div className="text-[22px] font-bold tracking-[-0.02em] tabular-nums">
              {tile.value}
            </div>
            <div className="mt-0.5 text-[12px] font-semibold opacity-90">{tile.label}</div>
          </motion.div>
        ))}
      </div>

      {/* Optional Async AI Translation Job Link */}
      {commitResult.aiQueuedSegments > 0 && (
        <div className="mt-5 flex flex-col gap-2 rounded-[14px] bg-kpi-sky-bg px-4 py-3 text-kpi-sky-text sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-[13px] font-semibold">
            <Sparkles className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="tabular-nums">
              Async AI Translation queued for {commitResult.aiQueuedSegments} blank target cells
              (progress toast active in bottom-right).
            </span>
          </div>
          {commitResult.aiJobId && (
            <code className="font-mono text-[11.5px] font-semibold">
              Job: {commitResult.aiJobId}
            </code>
          )}
        </div>
      )}

      {/* Action Pills */}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-5">
        <PillButton
          variant="secondary"
          size="md"
          onClick={onViewAuditBatch}
          leftIcon={<History className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          View Audit Batch
        </PillButton>
        <PillButton
          variant="primary"
          size="md"
          onClick={onReturnToContainer}
          rightIcon={<ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          Return to Container Keys
        </PillButton>
      </div>
    </motion.section>
  )
}
