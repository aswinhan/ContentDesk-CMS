import * as Tabs from '@radix-ui/react-tabs'
import { motion } from 'motion/react'
import { cn } from '@/design-system/utils/cn'

export interface SlidingTabItem {
  id: string
  label: string
  badge?: string | number
}

export interface SlidingTabsProps {
  items: SlidingTabItem[]
  value: string
  onValueChange: (value: string) => void
  layoutId?: string
  className?: string
}

export function SlidingTabs({
  items,
  value,
  onValueChange,
  layoutId = 'sliding-tabs-underline',
  className,
}: SlidingTabsProps) {
  return (
    <Tabs.Root value={value} onValueChange={onValueChange} className={className}>
      <Tabs.List className="flex items-center gap-6 border-b border-border-subtle">
        {items.map((item) => {
          const isActive = item.id === value
          return (
            <Tabs.Trigger
              key={item.id}
              value={item.id}
              className={cn(
                'relative inline-flex cursor-pointer items-center gap-2 pb-3 text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none',
                isActive ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary',
              )}
            >
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="tabular-nums rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
                  {item.badge}
                </span>
              )}
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-full bg-primary"
                />
              )}
            </Tabs.Trigger>
          )
        })}
      </Tabs.List>
    </Tabs.Root>
  )
}
