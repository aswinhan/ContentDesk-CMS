import { useState } from 'react'
import { AlertTriangle, ShieldAlert, Trash2 } from 'lucide-react'
import { PillButton, RoundedModal } from '@/design-system/primitives'
import {
  useSoftDeleteStaticText,
  type StaticTextKeyRecord,
} from '@/features/containers/staticTextApi'
import { useUiShellStore } from '@/core/stores/useUiShellStore'

export interface SoftDeleteKeyModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  envId: string
  containerId: string
  targets: StaticTextKeyRecord[]
  requiresHotfixReason: boolean
  environmentName: string
  onDeleted?: (deletedIds: string[]) => void
}

export function SoftDeleteKeyModal({
  open,
  onOpenChange,
  projectId,
  envId,
  containerId,
  targets,
  requiresHotfixReason,
  environmentName,
  onDeleted,
}: SoftDeleteKeyModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const softDeleteMutation = useSoftDeleteStaticText()

  const [reason, setReason] = useState('')
  const [hotfixReason, setHotfixReason] = useState('')
  const [touched, setTouched] = useState(false)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setReason('')
      setHotfixReason('')
      setTouched(false)
    }
    onOpenChange(nextOpen)
  }

  const trimmedReason = reason.trim()
  const trimmedHotfix = hotfixReason.trim()
  const isValid =
    trimmedReason.length > 0 && (!requiresHotfixReason || trimmedHotfix.length > 0)

  const handleConfirm = async () => {
    setTouched(true)
    if (!isValid || targets.length === 0) return

    const keyIds = targets.map((t) => t.id)
    try {
      const res = await softDeleteMutation.mutateAsync({
        projectId,
        envId,
        containerId,
        keyIds,
        reason: trimmedReason,
        hotfixReason: requiresHotfixReason ? trimmedHotfix : undefined,
      })
      pushToast({
        title: `${targets.length === 1 ? 'Key' : `${targets.length} keys`} soft-deleted & audited`,
        description: `Logged to SHA-256 Activity Audit Trail (${res.auditHash}).`,
        tone: 'success',
      })
      onDeleted?.(res.deletedIds)
      handleOpenChange(false)
    } catch (err) {
      pushToast({
        title: 'Soft delete failed',
        description: err instanceof Error ? err.message : 'Unable to soft-delete selected keys.',
        tone: 'error',
      })
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={handleOpenChange}
      title={
        targets.length === 1
          ? 'Soft Delete StaticText Key'
          : `Soft Delete ${targets.length} StaticText Keys`
      }
      subtitle="Keys are archived with full SHA-256 audit traceability rather than permanently erased."
      icon={<Trash2 className="h-5 w-5" strokeWidth={1.75} />}
      footer={
        <div className="flex w-full items-center justify-end gap-2.5">
          <PillButton
            variant="secondary"
            size="md"
            onClick={() => onOpenChange(false)}
            disabled={softDeleteMutation.isPending}
          >
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            size="md"
            onClick={() => void handleConfirm()}
            disabled={!isValid || softDeleteMutation.isPending}
            leftIcon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />}
          >
            {softDeleteMutation.isPending ? 'Archiving...' : 'Confirm Soft Delete'}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {requiresHotfixReason && (
          <div className="flex items-start gap-2.5 rounded-[14px] border border-primary/25 border-l-4 border-l-primary bg-brand-soft p-3 text-brand-soft-text">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
            <div className="text-[12.5px] leading-[1.45]">
              <p className="font-semibold">
                Active Production Hotfix (<span className="font-mono">{environmentName}</span>)
              </p>
              <p className="mt-0.5 opacity-90">
                Removing keys in Active Production affects live API consumers immediately. A Hotfix
                Reason is mandatory.
              </p>
            </div>
          </div>
        )}

        <div className="rounded-[14px] border border-border-subtle bg-surface-subtle p-3">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
            Selected Key{targets.length === 1 ? '' : 's'} ({targets.length})
          </p>
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {targets.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center rounded-full border border-border-subtle bg-surface px-2.5 py-1 font-mono text-[11.5px] font-medium text-text-primary"
              >
                {item.keyPath}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="soft-delete-reason"
            className="text-[12.5px] font-semibold text-text-primary"
          >
            Audit Reason <span className="text-primary">*</span>
          </label>
          <textarea
            id="soft-delete-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="e.g., Deprecated legacy motor sizing formula replaced by v3 wizard step."
            className="w-full resize-none rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {touched && trimmedReason.length === 0 && (
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-brand-soft-text">
              <AlertTriangle className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
              Mandatory reason is required before soft-deleting.
            </p>
          )}
        </div>

        {requiresHotfixReason && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="soft-delete-hotfix-reason"
              className="text-[12.5px] font-semibold text-text-primary"
            >
              Production Hotfix Reason <span className="text-primary">*</span>
            </label>
            <input
              id="soft-delete-hotfix-reason"
              type="text"
              value={hotfixReason}
              onChange={(e) => setHotfixReason(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder="e.g., INC-4821: Remove duplicate thermal alert key from prod-v2"
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            {touched && trimmedHotfix.length === 0 && (
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-brand-soft-text">
                <AlertTriangle className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
                Hotfix Reason is required for Active Production changes.
              </p>
            )}
          </div>
        )}
      </div>
    </RoundedModal>
  )
}
