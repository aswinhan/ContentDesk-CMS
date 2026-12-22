import { useEffect } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import {
  useUiShellStore,
  type AsyncJobToastItem,
  type ToastItem,
  type ToastTone,
} from '@/core/stores/useUiShellStore'
import { cn } from '@/design-system/utils/cn'

const toneConfig: Record<ToastTone, { tile: string; bar: string }> = {
  info: { tile: 'bg-kpi-sky-bg text-kpi-sky-text', bar: 'bg-status-approved' },
  success: { tile: 'bg-kpi-mint-bg text-kpi-mint-text', bar: 'bg-status-published' },
  warning: { tile: 'bg-kpi-peach-bg text-kpi-peach-text', bar: 'bg-status-review' },
  error: { tile: 'bg-brand-soft text-brand-soft-text', bar: 'bg-error' },
}

function ToneIcon({ tone }: { tone: ToastTone }) {
  switch (tone) {
    case 'success':
      return <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
    case 'warning':
      return <AlertTriangle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
    case 'error':
      return <AlertCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
    default:
      return <Info className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
  }
}

function StandardToastCard({ toast }: { toast: ToastItem }) {
  const dismissToast = useUiShellStore((s) => s.dismissToast)
  const duration = toast.durationMs ?? 4000
  const cfg = toneConfig[toast.tone]

  useEffect(() => {
    const timer = window.setTimeout(() => {
      dismissToast(toast.id)
    }, duration)
    return () => window.clearTimeout(timer)
  }, [toast.id, duration, dismissToast])

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.96 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      role="status"
      className="relative w-full max-w-[380px] overflow-hidden rounded-[16px] border border-border-subtle bg-surface-elevated p-4 shadow-[var(--shadow-floating)]"
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]',
            cfg.tile,
          )}
        >
          <ToneIcon tone={toast.tone} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-text-primary">{toast.title}</p>
          {toast.description && (
            <p className="mt-0.5 truncate text-[12.5px] text-text-secondary">
              {toast.description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => dismissToast(toast.id)}
          aria-label="Dismiss notification"
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* Shrinking 4s Auto-Dismiss Hairline */}
      <motion.div
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: duration / 1000, ease: 'linear' }}
        style={{ transformOrigin: 'left' }}
        className={cn('absolute right-0 bottom-0 left-0 h-[2.5px]', cfg.bar)}
      />
    </motion.div>
  )
}

export function AsyncProgressToast({ job }: { job: AsyncJobToastItem }) {
  const removeAsyncJob = useUiShellStore((s) => s.removeAsyncJob)
  const isDone = job.status === 'completed'
  const isFailed = job.status === 'failed'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.96 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-[380px] overflow-hidden rounded-[16px] border border-border-subtle bg-surface-elevated p-4 shadow-[var(--shadow-floating)]"
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]',
            isDone
              ? 'bg-kpi-mint-bg text-kpi-mint-text'
              : isFailed
                ? 'bg-brand-soft text-brand-soft-text'
                : 'bg-brand-soft text-primary',
          )}
        >
          {isDone ? (
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          ) : isFailed ? (
            <AlertCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.75} aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[13px] font-semibold text-text-primary">{job.title}</p>
            <span className="tabular-nums text-[12px] font-semibold text-text-primary">
              {job.progress}%
            </span>
          </div>
          <p className="mt-0.5 truncate text-[12px] text-text-secondary">{job.stage}</p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
            <motion.div
              animate={{ width: `${job.progress}%` }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'h-full rounded-full',
                isDone ? 'bg-status-published' : isFailed ? 'bg-error' : 'bg-primary',
              )}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => removeAsyncJob(job.jobId)}
          aria-label="Close job progress"
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </motion.div>
  )
}

export function ToastStack() {
  const toasts = useUiShellStore((s) => s.toasts)
  const activeJobs = useUiShellStore((s) => s.activeJobs)
  const jobList = Object.values(activeJobs)

  if (toasts.length === 0 && jobList.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-center gap-2.5 md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:items-end"
    >
      <AnimatePresence mode="popLayout">
        {jobList.map((job) => (
          <div key={job.jobId} className="pointer-events-auto w-full md:w-[380px]">
            <AsyncProgressToast job={job} />
          </div>
        ))}
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto w-full md:w-[380px]">
            <StandardToastCard toast={toast} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  )
}
