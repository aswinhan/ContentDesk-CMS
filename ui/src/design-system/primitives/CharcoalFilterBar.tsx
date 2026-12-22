import type { ReactNode } from 'react'
import { Search } from 'lucide-react'
import { motion } from 'motion/react'
import { cn } from '@/design-system/utils/cn'

export interface FilterChipOption {
  id: string
  label: string
  count?: number
}

export interface CharcoalFilterBarProps {
  chips: FilterChipOption[]
  activeChipId: string
  onChipChange: (id: string) => void
  searchValue?: string
  onSearchChange?: (val: string) => void
  searchPlaceholder?: string
  rightSlot?: ReactNode
  layoutGroupId?: string
  className?: string
}

export function CharcoalFilterBar({
  chips,
  activeChipId,
  onChipChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Filter...',
  rightSlot,
  layoutGroupId = 'charcoal-filter',
  className,
}: CharcoalFilterBarProps) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-3 md:flex-row md:items-center',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filters">
        {chips.map((chip) => {
          const isActive = chip.id === activeChipId
          return (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChipChange(chip.id)}
              className={cn(
                'relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition-colors duration-150',
                isActive
                  ? 'text-chip-active-text'
                  : 'border border-border-subtle bg-surface-subtle text-text-secondary hover:bg-surface-hover hover:text-text-primary',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId={`${layoutGroupId}-pill`}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 rounded-full bg-chip-active-bg shadow-[var(--shadow-resting)]"
                />
              )}
              <span className="relative z-10">{chip.label}</span>
              {chip.count !== undefined && (
                <span
                  className={cn(
                    'tabular-nums relative z-10 inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold',
                    isActive
                      ? 'bg-surface/20 text-chip-active-text'
                      : 'bg-surface text-text-secondary',
                  )}
                >
                  {chip.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-2.5">
        {onSearchChange !== undefined && (
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchValue ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 w-full min-w-[200px] rounded-full border border-border-subtle bg-surface pr-3.5 pl-9 text-[13px] text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>
        )}
        {rightSlot}
      </div>
    </div>
  )
}
