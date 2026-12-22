import type { ReactNode } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { cn } from '@/design-system/utils/cn'

export interface AppTooltipProps {
  content: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  sideOffset?: number
  delayDuration?: number
  children: ReactNode
}

export function AppTooltip({
  content,
  side = 'top',
  sideOffset = 6,
  delayDuration = 140,
  children,
}: AppTooltipProps) {
  return (
    <Tooltip.Root delayDuration={delayDuration}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={side}
          sideOffset={sideOffset}
          className={cn(
            'z-50 max-w-xs rounded-[10px] px-2.5 py-1.5 text-[12px] font-medium shadow-[var(--shadow-floating)]',
            'animate-in fade-in-0 zoom-in-95 duration-150',
          )}
          style={{
            backgroundColor: 'var(--color-tooltip-bg)',
            color: 'var(--color-tooltip-text)',
            border: '1px solid var(--color-tooltip-border)',
          }}
        >
          {content}
          <Tooltip.Arrow style={{ fill: 'var(--color-tooltip-bg)' }} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
