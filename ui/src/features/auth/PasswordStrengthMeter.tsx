import { Check } from 'lucide-react'
import { cn } from '@/design-system/utils/cn'
import { evaluatePasswordStrength } from '@/features/auth/authSchemas'

export interface PasswordStrengthMeterProps {
  password: string
  showChecklist?: boolean
}

const segmentColors: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-surface-hover',
  1: 'bg-error',
  2: 'bg-status-draft',
  3: 'bg-status-approved',
  4: 'bg-status-published',
}

const labelColors: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'text-text-muted',
  1: 'text-brand-soft-text',
  2: 'text-status-draft',
  3: 'text-status-approved',
  4: 'text-kpi-mint-text',
}

export function PasswordStrengthMeter({
  password,
  showChecklist = false,
}: PasswordStrengthMeterProps) {
  const { score, label, checks } = evaluatePasswordStrength(password)
  const activeColor = segmentColors[score]

  const checklistItems = [
    { key: 'minLength', label: '12+ chars', met: checks.minLength },
    { key: 'upperAndLower', label: 'Upper & lower', met: checks.upperAndLower },
    { key: 'number', label: 'Number', met: checks.number },
    { key: 'special', label: 'Symbol', met: checks.special },
  ]

  return (
    <div className="flex flex-col gap-1.5 pt-1" data-testid="password-strength-meter">
      <div className="flex items-center gap-2">
        <div
          className="grid flex-1 grid-cols-4 gap-1.5"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={score}
          aria-label={`Password strength: ${label}`}
        >
          {[1, 2, 3, 4].map((idx) => (
            <span
              key={idx}
              className={cn(
                'h-1.5 rounded-full transition-colors duration-200',
                score >= idx ? activeColor : 'bg-surface-hover',
              )}
            />
          ))}
        </div>
        <span
          className={cn(
            'min-w-[44px] text-right text-[11px] font-semibold tabular-nums',
            labelColors[score],
          )}
        >
          {score === 0 ? '—' : label}
        </span>
      </div>

      {showChecklist && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-0.5 sm:grid-cols-4">
          {checklistItems.map((item) => (
            <span
              key={item.key}
              className={cn(
                'inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150',
                item.met ? 'text-kpi-mint-text' : 'text-text-muted',
              )}
            >
              <Check
                className={cn('h-3 w-3 shrink-0', item.met ? 'opacity-100' : 'opacity-35')}
                strokeWidth={2.25}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
