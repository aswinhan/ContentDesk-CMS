import { Lock } from 'lucide-react'
import { AppTooltip } from '@/design-system/primitives/AppTooltip'
import { cn } from '@/design-system/utils/cn'

const TOKEN_REGEX =
  /(\{\{[^}]+\}\}|\{[a-zA-Z0-9_.-]+\}|%[sdif]|<\/?[a-zA-Z][a-zA-Z0-9]*\b[^>]*>|2π|ΔT|[πλΩΔ±≤≥°])/g

export interface ProtectedTokenTextProps {
  text: string
  className?: string
}

export function ProtectedTokenText({ text, className }: ProtectedTokenTextProps) {
  const parts = text.split(TOKEN_REGEX)

  return (
    <span className={cn('leading-[1.6]', className)}>
      {parts.map((part, idx) => {
        if (!part) return null
        const isProtected =
          /^(\{\{[^}]+\}\}|\{[a-zA-Z0-9_.-]+\}|%[sdif]|<\/?[a-zA-Z][a-zA-Z0-9]*\b[^>]*>|2π|ΔT|[πλΩΔ±≤≥°])$/.test(
            part,
          )

        if (!isProtected) {
          return <span key={idx}>{part}</span>
        }

        return (
          <AppTooltip key={idx} content="Locked from AI translation">
            <span className="mx-0.5 inline-flex items-center gap-1 rounded-full bg-kpi-sky-bg px-2 py-0.5 font-mono text-[12px] font-medium text-kpi-sky-text align-baseline">
              <Lock className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{part}</span>
            </span>
          </AppTooltip>
        )
      })}
    </span>
  )
}
