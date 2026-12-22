import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/design-system/utils/cn'

export type PillButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'red-outline'
export type PillButtonSize = 'sm' | 'md' | 'lg'

export interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PillButtonVariant
  size?: PillButtonSize
  loading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}

const variantClasses: Record<PillButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-hover shadow-[var(--shadow-cta-glow)] focus-visible:ring-primary/30',
  secondary:
    'bg-surface text-text-primary border border-border-subtle hover:bg-surface-hover shadow-[var(--shadow-resting)] focus-visible:ring-primary/20',
  ghost:
    'bg-transparent text-text-secondary hover:bg-surface-hover hover:text-text-primary focus-visible:ring-primary/20',
  destructive:
    'bg-error text-on-primary hover:bg-primary-hover shadow-[var(--shadow-cta-glow)] focus-visible:ring-error/30',
  'red-outline':
    'bg-brand-soft text-brand-soft-text border border-primary/30 hover:bg-primary hover:text-on-primary focus-visible:ring-primary/25',
}

const sizeClasses: Record<PillButtonSize, string> = {
  sm: 'h-8 px-3 text-[12px] gap-1.5',
  md: 'h-10 px-4 text-[13px] gap-2',
  lg: 'h-11 px-5 text-[14px] gap-2',
}

export const PillButton = forwardRef<HTMLButtonElement, PillButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      className,
      children,
      type = 'button',
      ...rest
    },
    ref,
  ) => {
    const isDisabled = Boolean(disabled || loading)

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cn(
          'theme-transition inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold tracking-[0.005em] whitespace-nowrap select-none',
          'transition-transform duration-100 ease-[var(--ease-tactile-snap)] active:scale-[0.97]',
          'focus-visible:ring-2 focus-visible:outline-none',
          'disabled:pointer-events-none disabled:opacity-55',
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...rest}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          leftIcon
        )}
        {children}
        {!loading && rightIcon}
      </button>
    )
  },
)

PillButton.displayName = 'PillButton'
