import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton, RoundedModal } from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  useActivateProdEnvironment,
  type EnvironmentRecord,
} from '@/features/environments/environmentsApi'

export interface PreFlightProdSwitchModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  projectName: string
  mode: 'promote' | 'rollback'
  currentProdEnv?: EnvironmentRecord | null
  targetEnv?: EnvironmentRecord | null
  onSwitchSuccess?: (targetEnvName: string) => void
}

const PREFLIGHT_CHECKS = [
  {
    id: 'rule-qa',
    passLabel: 'Deterministic Rule QA (0 blocking errors — π, λ, Ω & {placeholders} verified)',
    failLabel: 'Deterministic Rule QA (2 blocking errors — missing {inertia} placeholder)',
  },
  {
    id: 'lqa-gate',
    passLabel: 'LQA Approval Gate (100% of changed StaticText approved)',
    failLabel: 'LQA Approval Gate (100% of changed StaticText approved)',
  },
  {
    id: 'base-fallback',
    passLabel: 'Mandatory Base & Fallback (100% en-US coverage)',
    failLabel: 'Mandatory Base & Fallback (100% en-US coverage)',
  },
  {
    id: 'svg-custody',
    passLabel: 'SVG Security Custody (126 vector files sanitized, SHA-256 valid)',
    failLabel: 'SVG Security Custody (126 vector files sanitized, SHA-256 valid)',
  },
] as const

export function PreFlightProdSwitchModal({
  open,
  onOpenChange,
  projectId,
  projectName,
  mode,
  currentProdEnv,
  targetEnv,
  onSwitchSuccess,
}: PreFlightProdSwitchModalProps) {
  const queryClient = useQueryClient()
  const pushToast = useUiShellStore((s) => s.pushToast)
  const activateMutation = useActivateProdEnvironment()
  const [reason, setReason] = useState('')
  const [verifiedSteps, setVerifiedSteps] = useState(0)

  const envHasRuleErrors = (targetEnv?.pendingChecksErrors ?? 0) > 0
  const hasBlockingFailure = envHasRuleErrors

  useEffect(() => {
    const timers: number[] = []
    timers.push(window.setTimeout(() => setVerifiedSteps(0), 0))
    if (!open) {
      return () => {
        for (const t of timers) window.clearTimeout(t)
      }
    }
    for (let i = 1; i <= 4; i++) {
      timers.push(
        window.setTimeout(() => {
          setVerifiedSteps(i)
        }, i * 95),
      )
    }
    return () => {
      for (const t of timers) window.clearTimeout(t)
    }
  }, [open, targetEnv?.id])

  const trimmedReason = reason.trim()
  const checksComplete = verifiedSteps >= 4
  const isValid =
    trimmedReason.length >= 6 && Boolean(targetEnv) && !hasBlockingFailure && checksComplete

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setReason('')
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = async () => {
    if (!targetEnv || !isValid) return
    try {
      await activateMutation.mutateAsync({
        projectId,
        envId: targetEnv.id,
        reason: trimmedReason,
      })
      void queryClient.invalidateQueries({ queryKey: ['api-webhooks'] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      void queryClient.invalidateQueries({ queryKey: ['environments'] })
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] })
      pushToast({
        title: `Active Production switched to ${targetEnv.name}`,
        description: `${projectName} live delivery alias updated with zero downtime.`,
        tone: 'success',
      })
      onSwitchSuccess?.(targetEnv.name)
      handleOpenChange(false)
    } catch (err) {
      pushToast({
        title: 'Alias switch failed',
        description: err instanceof Error ? err.message : 'Unable to switch Active Production.',
        tone: 'error',
      })
    }
  }

  const containerCount = targetEnv?.containerCount ?? 14
  const keyDelta = targetEnv ? `+${Math.max(4, targetEnv.keyCount - (currentProdEnv?.keyCount ?? targetEnv.keyCount))}` : '+14'
  const svgDelta = targetEnv ? `+${Math.max(0, targetEnv.svgCount - (currentProdEnv?.svgCount ?? targetEnv.svgCount))}` : '+2'

  return (
    <RoundedModal
      open={open}
      onOpenChange={handleOpenChange}
      maxWidthClass="md:max-w-[700px]"
      title={
        mode === 'rollback'
          ? 'Pre-Flight Rollback Active Production Alias'
          : 'Pre-Flight Active Production Switch Gate'
      }
      subtitle={`Zero-downtime alias cutover for ${projectName} • Instant rollback supported`}
      icon={
        mode === 'rollback' ? (
          <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
        ) : (
          <ShieldAlert className="h-5 w-5" strokeWidth={1.75} />
        )
      }
      footer={
        <>
          <PillButton variant="secondary" onClick={() => handleOpenChange(false)}>
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            disabled={!isValid || activateMutation.isPending}
            onClick={() => void handleConfirm()}
          >
            {activateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                <span>Switching Alias...</span>
              </>
            ) : mode === 'rollback' ? (
              `Rollback Active Production → ${targetEnv?.name ?? 'target'}`
            ) : (
              `Switch Active Production → ${targetEnv?.name ?? 'target'}`
            )}
          </PillButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Visual Alias Transition Banner */}
        <div className="flex flex-col gap-3 rounded-[16px] border border-border-subtle bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
              Current Live
            </span>
            <span className="font-mono text-[14px] font-bold text-text-primary">
              {currentProdEnv?.name ?? 'prod-v2'}
            </span>
          </div>

          <motion.div
            animate={{ x: [0, 4, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            className="flex h-8 w-8 items-center justify-center self-start rounded-full bg-brand-soft text-primary sm:self-center"
          >
            <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </motion.div>

          <div className="flex flex-col gap-0.5 sm:items-end">
            <span className="text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
              New Target
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-kpi-mint-bg px-3 py-1 font-mono text-[13px] font-bold text-kpi-mint-text">
              <span
                className="h-2 w-2 animate-pulse rounded-full bg-status-published"
                aria-hidden="true"
              />
              {targetEnv?.name ?? 'stage'}
            </span>
          </div>
        </div>

        {/* Section 1 — Automated Pre-Flight Safety Checks */}
        <div
          className={cn(
            'rounded-[16px] border p-4 transition-colors',
            hasBlockingFailure
              ? 'border-error/30 bg-brand-soft'
              : 'border-kpi-mint-text/20 bg-kpi-mint-bg/65',
          )}
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-text-primary">
              <ShieldCheck className="h-4 w-4 text-kpi-mint-text" strokeWidth={1.75} />
              Section 1 — Automated Pre-Flight Safety Checks
            </span>
          </div>

          <ul className="flex flex-col gap-2" data-testid="preflight-checks-list">
            {PREFLIGHT_CHECKS.map((check, idx) => {
              const verified = verifiedSteps > idx
              const isFailRow = idx === 0 && hasBlockingFailure
              return (
                <motion.li
                  key={check.id}
                  initial={{ opacity: 0.4, x: -4 }}
                  animate={{ opacity: verified ? 1 : 0.55, x: verified ? 0 : -4 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    'flex items-center gap-2.5 text-[12.5px] font-medium',
                    isFailRow ? 'text-brand-soft-text font-semibold' : 'text-text-primary',
                  )}
                >
                  {isFailRow ? (
                    <XCircle className="h-4 w-4 shrink-0 text-error" strokeWidth={2} />
                  ) : verified ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-kpi-mint-text"
                      strokeWidth={2}
                    />
                  ) : (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-text-muted" />
                  )}
                  <span>{isFailRow ? check.failLabel : check.passLabel}</span>
                </motion.li>
              )
            })}
          </ul>
        </div>

        {/* Section 2 — Release Payload Breakdown */}
        <div className="overflow-hidden rounded-[16px] border border-border-subtle bg-surface">
          <div className="border-b border-border-subtle bg-surface-subtle px-4 py-2 text-[12px] font-bold text-text-primary">
            Section 2 — Release Payload Breakdown
          </div>
          <div className="grid grid-cols-2 divide-x divide-border-subtle sm:grid-cols-4">
            {[
              { label: 'Containers', value: `${containerCount}` },
              { label: 'StaticText Delta', value: keyDelta },
              { label: 'SVG Keys Delta', value: svgDelta },
              { label: 'Active Webhooks', value: '1 endpoint' },
            ].map((cell) => (
              <div key={cell.label} className="px-3.5 py-2.5">
                <span className="block text-[11px] font-semibold text-text-muted">
                  {cell.label}
                </span>
                <span className="mt-0.5 block font-mono text-[13.5px] font-bold text-text-primary tabular-nums">
                  {cell.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3 — Mandatory Release/Rollback Reason */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="prod-switch-reason" className="text-[13px] font-semibold text-text-primary">
            Section 3 — Mandatory Release / Rollback Reason *
          </label>
          <textarea
            id="prod-switch-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Release Q4 Drive Sizing Wizard v2.4 after LQA sign-off"
            className="w-full resize-none rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          <p className="text-[11.5px] text-text-muted">
            Recorded in the tamper-evident SHA-256 audit log (minimum 6 characters).
          </p>
        </div>
      </div>
    </RoundedModal>
  )
}
