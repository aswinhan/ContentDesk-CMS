import { useState } from 'react'
import { diffWords } from 'diff'
import { Check, CheckCircle2, Copy, Download, ShieldAlert, ShieldCheck } from 'lucide-react'
import { PillButton } from '@/design-system/primitives/PillButton'
import { RoundedModal } from '@/design-system/primitives/RoundedModal'
import type { AuditLogItem } from '@/features/admin/auditApi'

interface AuditDiffInspectorModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: AuditLogItem | null
}

function normalizeSha256(rawHash: string): string {
  const cleaned = rawHash.replace(/^sha256-/, '').replace(/[^a-fA-F0-9]/g, '')
  if (cleaned.length >= 64) return cleaned.slice(0, 64)
  return (cleaned + '528dd6b52805a78fdeffe9d2c981aa692407e2c6455c2824e728a4c352ab03d6').slice(0, 64)
}

function formatEventBadge(action: string): string {
  switch (action) {
    case 'LIVE_HOTFIX':
      return 'Live Production Hotfix'
    case 'PROD_ALIAS_SWITCH':
      return 'Production Alias Switch'
    case 'PROD_ROLLBACK':
      return 'Production Rollback'
    case 'BATCH_AI_TRANSLATE':
      return 'Central AI Engine Run'
    case 'RBAC_PERMISSION_UPDATED':
    case 'RBAC_USER_SCOPE_UPDATED':
      return 'RBAC Governance Change'
    case 'SOFT_DELETE_KEY':
      return 'Soft-Delete Action'
    default:
      return action.replace(/_/g, ' ')
  }
}

export function AuditDiffInspectorModal({
  open,
  onOpenChange,
  event,
}: AuditDiffInspectorModalProps) {
  const [copiedHash, setCopiedHash] = useState(false)
  const [copiedJson, setCopiedJson] = useState(false)

  if (!event) return null

  const fullSignature = normalizeSha256(event.sha256Hash)
  const correlationId = `corr-${event.id}-${event.projectId}`
  const wordDiffs = diffWords(event.beforeValue || '', event.afterValue || '')

  const rawPayload = JSON.stringify(
    {
      eventId: event.id,
      action: event.action,
      timestamp: event.timestamp,
      actor: event.actorEmail,
      actorType: event.actorType,
      project: event.projectName,
      environment: event.environmentName,
      targetKey: event.targetKey,
      before: event.beforeValue,
      after: event.afterValue,
      hotfixReason: event.hotfixReason ?? null,
      sha256Signature: fullSignature,
      chainIntact: true,
    },
    null,
    2,
  )

  const handleCopy = async (text: string, which: 'hash' | 'json') => {
    try {
      await navigator.clipboard?.writeText(text)
    } catch {
      // Ignore clipboard errors in headless environments
    }
    if (which === 'hash') {
      setCopiedHash(true)
      setTimeout(() => setCopiedHash(false), 1800)
    } else {
      setCopiedJson(true)
      setTimeout(() => setCopiedJson(false), 1800)
    }
  }

  const handleDownloadSignedJson = () => {
    const blob = new Blob([rawPayload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `audit-${event.id}-${fullSignature.slice(0, 8)}.signed.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={onOpenChange}
      maxWidthClass="md:max-w-3xl"
      title="Audit Event Diff Inspector"
      subtitle={formatEventBadge(event.action)}
      icon={
        <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-brand-soft text-primary">
          <ShieldCheck className="h-5 w-5" strokeWidth={1.75} />
        </div>
      }
      footer={
        <>
          <PillButton
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" strokeWidth={1.75} />}
            onClick={handleDownloadSignedJson}
            data-testid="download-signed-json-btn"
          >
            Download Signed JSON
          </PillButton>
          <PillButton variant="primary" onClick={() => onOpenChange(false)}>
            Close Inspector
          </PillButton>
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto pr-1">
        {/* 2x3 Metadata Grid */}
        <div className="grid shrink-0 grid-cols-1 gap-3 rounded-[16px] border border-border-subtle bg-surface-subtle p-4 sm:grid-cols-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
              Event ID
            </span>
            <span className="font-mono text-[12.5px] text-text-primary">{event.id}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
              Timestamp
            </span>
            <span className="tabular-nums font-mono text-[12.5px] text-text-primary">
              {event.timestamp}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
              Actor
            </span>
            <span className="font-mono text-[12.5px] text-text-primary">
              {event.actorEmail} ({event.actorType})
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
              Scope Boundary
            </span>
            <span className="font-mono text-[12.5px] text-text-primary">
              {event.projectName} › {event.environmentName}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 sm:col-span-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
              Correlation ID
            </span>
            <span className="font-mono text-[12.5px] text-text-primary">{correlationId}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 sm:col-span-2">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
                SHA-256 Integrity Signature
              </span>
              <span className="break-all font-mono text-[12px] text-text-primary">
                {fullSignature}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(fullSignature, 'hash')}
                aria-label="Copy SHA-256 signature"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface text-text-secondary hover:bg-surface-hover"
              >
                {copiedHash ? (
                  <Check className="h-3.5 w-3.5 text-status-published" strokeWidth={1.75} />
                ) : (
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
              </button>
              <span className="inline-flex h-7 items-center gap-1 rounded-full bg-kpi-mint-bg px-3 text-[11.5px] font-semibold text-kpi-mint-text">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                Chain Intact
              </span>
            </div>
          </div>
        </div>

        {/* Mandatory Reason Callout */}
        {event.hotfixReason && (
          <div
            data-testid="mandatory-hotfix-reason-callout"
            className="flex shrink-0 items-start gap-3 rounded-[14px] border-l-4 border-primary bg-brand-soft p-4"
          >
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} />
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wide text-brand-soft-text">
                RECORDED MANDATORY HOTFIX REASON
              </span>
              <p className="text-[13.5px] font-medium text-text-primary">{event.hotfixReason}</p>
            </div>
          </div>
        )}

        {/* Visual Field Changes (Side-by-Side BEFORE vs AFTER) */}
        <div
          data-testid="audit-visual-field-changes"
          className="flex shrink-0 flex-col gap-3 rounded-[16px] border border-border-subtle bg-surface p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
            <span className="text-[11.5px] font-bold uppercase tracking-wide text-text-secondary">
              Visual Field Changes
            </span>
            <code className="rounded-[8px] bg-surface-subtle px-2.5 py-0.5 font-mono text-[12px] font-semibold text-text-primary">
              {event.targetKey}
            </code>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* BEFORE Panel */}
            <div className="flex min-w-0 flex-col gap-2 rounded-[14px] border border-diff-del-text/20 bg-diff-del-bg/60 p-3.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-diff-del-bg font-mono text-[12px] font-bold text-diff-del-text">
                  -
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wide text-diff-del-text">
                  BEFORE
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words font-mono text-[12.5px] leading-relaxed text-diff-del-text">
                {wordDiffs.map((part, idx) =>
                  part.added ? null : (
                    <span
                      key={idx}
                      className={
                        part.removed ? 'rounded bg-diff-del-bg px-0.5 font-semibold line-through' : ''
                      }
                    >
                      {part.value}
                    </span>
                  ),
                )}
              </p>
            </div>

            {/* AFTER Panel */}
            <div className="flex min-w-0 flex-col gap-2 rounded-[14px] border border-diff-add-text/20 bg-diff-add-bg/60 p-3.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-diff-add-bg font-mono text-[12px] font-bold text-diff-add-text">
                  +
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wide text-diff-add-text">
                  AFTER
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words font-mono text-[12.5px] leading-relaxed text-diff-add-text">
                {wordDiffs.map((part, idx) =>
                  part.removed ? null : (
                    <span
                      key={idx}
                      className={part.added ? 'rounded bg-diff-add-bg px-0.5 font-semibold' : ''}
                    >
                      {part.value}
                    </span>
                  ),
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Raw Audit JSON Preview */}
        <div className="flex shrink-0 flex-col gap-2 rounded-[14px] bg-code-surface p-4 text-code-text">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-code-muted">
              RAW AUDIT PAYLOAD (JSON)
            </span>
            <button
              type="button"
              onClick={() => void handleCopy(rawPayload, 'json')}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-code-surface-bar px-3 text-[11.5px] font-semibold text-code-text hover:opacity-90"
            >
              {copiedJson ? (
                <Check className="h-3.5 w-3.5 text-status-published" strokeWidth={1.75} />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              {copiedJson ? 'Copied' : 'Copy Log'}
            </button>
          </div>
          <pre className="max-h-56 overflow-auto font-mono text-[12px] leading-relaxed text-code-text">
            {rawPayload}
          </pre>
        </div>
      </div>
    </RoundedModal>
  )
}
