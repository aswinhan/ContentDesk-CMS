import { useState } from 'react'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { PillButton, RoundedModal } from '@/design-system/primitives'

export interface LiveHotfixConfirmationModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  environmentName: string
  keyPath: string
  changedSummary: string[]
  isSendingToLqa: boolean
  isSubmitting: boolean
  onConfirm: (hotfixReason: string) => void
}

export function LiveHotfixConfirmationModal({
  open,
  onOpenChange,
  environmentName,
  keyPath,
  changedSummary,
  isSendingToLqa,
  isSubmitting,
  onConfirm,
}: LiveHotfixConfirmationModalProps) {
  const [hotfixReason, setHotfixReason] = useState('')
  const [touched, setTouched] = useState(false)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setHotfixReason('')
      setTouched(false)
    }
    onOpenChange(nextOpen)
  }

  const trimmed = hotfixReason.trim()
  const isValid = trimmed.length > 0 && !isSubmitting

  return (
    <RoundedModal
      open={open}
      onOpenChange={handleOpenChange}
      title="Confirm Live Production Hotfix"
      subtitle={`Direct ${isSendingToLqa ? 'LQA submission' : 'draft save'} in ${environmentName} is logged to the SHA-256 Activity Audit Trail.`}
      icon={<ShieldAlert className="h-5 w-5" strokeWidth={1.75} />}
      footer={
        <div className="flex w-full items-center justify-end gap-2.5">
          <PillButton
            variant="secondary"
            size="md"
            onClick={() => handleOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            size="md"
            disabled={!isValid}
            onClick={() => {
              setTouched(true)
              if (!isValid) return
              onConfirm(trimmed)
              handleOpenChange(false)
            }}
          >
            {isSubmitting ? 'Logging Hotfix...' : 'Confirm & Apply Hotfix'}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-[14px] border border-primary/25 border-l-4 border-l-primary bg-brand-soft p-3 text-[12.5px] text-brand-soft-text">
          <p className="font-semibold">
            Target Key: <span className="font-mono">{keyPath}</span>
          </p>
          <ul className="mt-1.5 list-disc pl-4 opacity-90">
            {changedSummary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="live-hotfix-reason-input"
            className="text-[12.5px] font-semibold text-text-primary"
          >
            Mandatory Hotfix Reason <span className="text-primary">*</span>
          </label>
          <textarea
            id="live-hotfix-reason-input"
            rows={3}
            value={hotfixReason}
            onChange={(e) => setHotfixReason(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="e.g., INC-4821: Restore missing λ symbol in es-ES torque hint on prod-v2"
            className="w-full resize-none rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {touched && trimmed.length === 0 && (
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-brand-soft-text">
              <AlertTriangle className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
              Hotfix Reason is mandatory for Active Production saves.
            </p>
          )}
        </div>
      </div>
    </RoundedModal>
  )
}
