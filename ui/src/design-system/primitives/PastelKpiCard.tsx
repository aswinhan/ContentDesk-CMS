import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/design-system/utils/cn'

export type KpiSlot = 'mint' | 'peach' | 'cream' | 'sky'

export interface PastelKpiCardProps {
  slot: KpiSlot
  label: string
  value: string | number
  icon: ReactNode
  deltaPill?: string
  progressPct?: number
  sparklinePoints?: number[]
  subtitle?: string
  className?: string
}

const slotStyles: Record<KpiSlot, { card: string; tile: string; accent: string }> = {
  mint: {
    card: 'bg-kpi-mint-bg border-kpi-mint-text/15',
    tile: 'bg-kpi-mint-tile text-kpi-mint-text',
    accent: 'text-kpi-mint-text',
  },
  peach: {
    card: 'bg-kpi-peach-bg border-kpi-peach-text/15',
    tile: 'bg-kpi-peach-tile text-kpi-peach-text',
    accent: 'text-kpi-peach-text',
  },
  cream: {
    card: 'bg-kpi-cream-bg border-kpi-cream-text/15',
    tile: 'bg-kpi-cream-tile text-kpi-cream-text',
    accent: 'text-kpi-cream-text',
  },
  sky: {
    card: 'bg-kpi-sky-bg border-kpi-sky-text/15',
    tile: 'bg-kpi-sky-tile text-kpi-sky-text',
    accent: 'text-kpi-sky-text',
  },
}

function buildSparklinePath(points: number[]): string {
  if (points.length < 2) return ''
  const min = Math.min(...points)
  const max = Math.max(...points)
  const range = max - min || 1
  return points
    .map((pt, idx) => {
      const x = (idx / (points.length - 1)) * 56 + 2
      const y = 18 - ((pt - min) / range) * 14
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

export function PastelKpiCard({
  slot,
  label,
  value,
  icon,
  deltaPill,
  progressPct,
  sparklinePoints,
  subtitle,
  className,
}: PastelKpiCardProps) {
  const styles = slotStyles[slot]

  return (
    <motion.article
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
      className={cn(
        'group theme-transition flex flex-col justify-between gap-3 rounded-[20px] border p-5',
        'shadow-[var(--shadow-resting)] hover:shadow-[var(--shadow-hover)]',
        styles.card,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className={cn('text-[13px] font-semibold leading-[1.3]', styles.accent)}>
            {label}
          </span>
          <p className="tabular-nums text-[28px] font-bold leading-[1.15] tracking-[-0.025em] text-text-primary">
            {value}
          </p>
        </div>
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] shadow-[var(--shadow-resting)]',
            'transition-transform duration-180 ease-[var(--ease-tactile-snap)] group-hover:scale-[1.06]',
            styles.tile,
          )}
        >
          {icon}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          {subtitle && (
            <span className="truncate text-[13px] leading-[1.45] text-text-secondary">
              {subtitle}
            </span>
          )}
          {deltaPill && (
            <span
              className={cn(
                'tabular-nums inline-flex shrink-0 items-center rounded-full bg-surface/80 px-2.5 py-0.5 text-[11px] font-semibold',
                styles.accent,
              )}
            >
              {deltaPill}
            </span>
          )}
          {sparklinePoints && sparklinePoints.length >= 2 && (
            <svg viewBox="0 0 60 20" className="h-5 w-14 shrink-0" fill="none" aria-hidden="true">
              <path
                d={buildSparklinePath(sparklinePoints)}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={styles.accent}
              />
            </svg>
          )}
        </div>

        {progressPct !== undefined && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface/70">
            <div
              className="h-full rounded-full bg-current transition-all duration-300"
              style={{
                width: `${Math.max(0, Math.min(100, progressPct))}%`,
                color: 'var(--color-status-review)',
              }}
            />
          </div>
        )}
      </div>
    </motion.article>
  )
}
