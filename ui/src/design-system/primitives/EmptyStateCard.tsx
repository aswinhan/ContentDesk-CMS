import type { ReactNode } from 'react'
import { PillButton } from '@/design-system/primitives/PillButton'
import { cn } from '@/design-system/utils/cn'

export interface EmptyStateCardProps {
  icon: ReactNode
  title: string
  description: string
  ctaLabel?: string
  onCtaClick?: () => void
  className?: string
}

export function EmptyStateCard({
  icon,
  title,
  description,
  ctaLabel,
  onCtaClick,
  className,
}: EmptyStateCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-4 rounded-[20px] border border-border-subtle bg-surface px-6 py-12 text-center shadow-[var(--shadow-resting)]',
        className,
      )}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-surface-subtle text-text-secondary">
        {icon}
      </div>
      <div className="flex max-w-md flex-col gap-1">
        <h3 className="text-[16px] font-semibold text-text-primary">{title}</h3>
        <p className="text-[13px] leading-[1.5] text-text-secondary">{description}</p>
      </div>
      {ctaLabel && onCtaClick && (
        <PillButton variant="primary" onClick={onCtaClick}>
          {ctaLabel}
        </PillButton>
      )}
    </div>
  )
}
