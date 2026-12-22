import { cn } from '@/design-system/utils/cn'

export type SkeletonVariant = 'kpi' | 'card' | 'table-row' | 'svg-card'

export function SkeletonShimmer({
  variant = 'card',
  className,
}: {
  variant?: SkeletonVariant
  className?: string
}) {
  if (variant === 'kpi') {
    return (
      <div
        className={cn(
          'flex h-[132px] flex-col justify-between rounded-[20px] border border-border-subtle bg-surface p-5',
          className,
        )}
      >
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-2">
            <div className="cd-skeleton h-3.5 w-24 rounded-full" />
            <div className="cd-skeleton h-7 w-16 rounded-[8px]" />
          </div>
          <div className="cd-skeleton h-9 w-9 rounded-[12px]" />
        </div>
        <div className="cd-skeleton h-3 w-36 rounded-full" />
      </div>
    )
  }

  if (variant === 'table-row') {
    return (
      <div
        className={cn(
          'flex h-[54px] items-center justify-between gap-4 border-b border-border-subtle px-4',
          className,
        )}
      >
        <div className="cd-skeleton h-4 w-44 rounded-full" />
        <div className="cd-skeleton h-4 w-64 rounded-full" />
        <div className="cd-skeleton h-6 w-20 rounded-full" />
      </div>
    )
  }

  if (variant === 'svg-card') {
    return (
      <div
        className={cn(
          'flex flex-col gap-3 rounded-[20px] border border-border-subtle bg-surface p-5',
          className,
        )}
      >
        <div className="cd-skeleton h-32 w-full rounded-[14px]" />
        <div className="cd-skeleton h-4 w-40 rounded-full" />
        <div className="flex gap-2">
          <div className="cd-skeleton h-6 w-14 rounded-full" />
          <div className="cd-skeleton h-6 w-14 rounded-full" />
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'flex h-[216px] flex-col justify-between rounded-[20px] border border-border-subtle bg-surface p-5',
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="cd-skeleton h-10 w-10 rounded-[12px]" />
          <div className="flex flex-col gap-1.5">
            <div className="cd-skeleton h-4 w-28 rounded-full" />
            <div className="cd-skeleton h-3 w-44 rounded-full" />
          </div>
        </div>
        <div className="cd-skeleton h-6 w-16 rounded-full" />
      </div>
      <div className="cd-skeleton h-2 w-full rounded-full" />
      <div className="flex items-center justify-between">
        <div className="cd-skeleton h-3.5 w-24 rounded-full" />
        <div className="cd-skeleton h-9 w-20 rounded-full" />
      </div>
    </div>
  )
}
