import { cn } from '@/design-system/utils/cn'

export type StatusKind =
  | 'published'
  | 'approved'
  | 'ai_draft'
  | 'needs_review'
  | 'outdated'
  | 'qa_error'
  | 'fallback'

export interface StatusPillProps {
  status: StatusKind
  label?: string
  pulse?: boolean
  className?: string
}

const statusConfig: Record<
  StatusKind,
  { defaultLabel: string; bg: string; text: string; dot: string }
> = {
  published: {
    defaultLabel: 'Published',
    bg: 'bg-kpi-mint-bg',
    text: 'text-kpi-mint-text',
    dot: 'bg-status-published',
  },
  approved: {
    defaultLabel: 'Approved',
    bg: 'bg-kpi-sky-bg',
    text: 'text-kpi-sky-text',
    dot: 'bg-status-approved',
  },
  ai_draft: {
    defaultLabel: 'AI Draft',
    bg: 'bg-kpi-cream-bg',
    text: 'text-kpi-cream-text',
    dot: 'bg-status-draft',
  },
  needs_review: {
    defaultLabel: 'Needs Review',
    bg: 'bg-kpi-peach-bg',
    text: 'text-kpi-peach-text',
    dot: 'bg-status-review',
  },
  outdated: {
    defaultLabel: 'Outdated',
    bg: 'bg-kpi-peach-bg',
    text: 'text-kpi-peach-text',
    dot: 'bg-status-review',
  },
  qa_error: {
    defaultLabel: 'Rule QA Error',
    bg: 'bg-brand-soft',
    text: 'text-brand-soft-text',
    dot: 'bg-status-error',
  },
  fallback: {
    defaultLabel: 'en-US Fallback',
    bg: 'bg-surface-hover',
    text: 'text-text-secondary',
    dot: 'bg-status-missing',
  },
}

export function StatusPill({ status, label, pulse = false, className }: StatusPillProps) {
  const cfg = statusConfig[status]

  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold tracking-[0.02em]',
        cfg.bg,
        cfg.text,
        className,
      )}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {pulse && (
          <span
            className={cn(
              'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75',
              cfg.dot,
            )}
          />
        )}
        <span className={cn('relative inline-flex h-1.5 w-1.5 rounded-full', cfg.dot)} />
      </span>
      <span>{label ?? cfg.defaultLabel}</span>
    </span>
  )
}
