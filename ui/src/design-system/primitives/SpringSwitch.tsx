import * as Switch from '@radix-ui/react-switch'
import { cn } from '@/design-system/utils/cn'

export interface SpringSwitchProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  'aria-label'?: string
  id?: string
  className?: string
}

export function SpringSwitch({
  checked,
  onCheckedChange,
  disabled,
  'aria-label': ariaLabel,
  id,
  className,
}: SpringSwitchProps) {
  return (
    <Switch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex h-5 w-10 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-180 ease-[var(--ease-tactile-snap)]',
        'focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-surface-hover border border-border-strong',
        className,
      )}
    >
      <Switch.Thumb
        className={cn(
          'pointer-events-none block h-4 w-4 rounded-full bg-on-primary shadow-sm transition-transform duration-180 ease-[var(--ease-spring-glide)]',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </Switch.Root>
  )
}
