import { diffWords } from 'diff'
import { cn } from '@/design-system/utils/cn'

export interface SideBySideDiffProps {
  beforeText: string
  afterText: string
  beforeLabel?: string
  afterLabel?: string
  className?: string
}

export function SideBySideDiff({
  beforeText,
  afterText,
  beforeLabel = 'Before',
  afterLabel = 'After',
  className,
}: SideBySideDiffProps) {
  const parts = diffWords(beforeText, afterText)

  return (
    <div className={cn('grid grid-cols-1 gap-3 md:grid-cols-2', className)}>
      <div className="flex flex-col gap-2 rounded-[16px] border border-border-subtle bg-surface-subtle p-4">
        <span className="text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
          {beforeLabel}
        </span>
        <p className="font-mono text-[12.5px] leading-[1.6] text-text-primary">
          {parts.map((part, i) => {
            if (part.added) return null
            if (part.removed) {
              return (
                <mark
                  key={i}
                  className="rounded-[6px] px-1 py-0.5 line-through"
                  style={{
                    backgroundColor: 'var(--color-diff-del-bg)',
                    color: 'var(--color-diff-del-text)',
                  }}
                >
                  {part.value}
                </mark>
              )
            }
            return <span key={i}>{part.value}</span>
          })}
        </p>
      </div>

      <div className="flex flex-col gap-2 rounded-[16px] border border-border-subtle bg-surface-subtle p-4">
        <span className="text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
          {afterLabel}
        </span>
        <p className="font-mono text-[12.5px] leading-[1.6] text-text-primary">
          {parts.map((part, i) => {
            if (part.removed) return null
            if (part.added) {
              return (
                <mark
                  key={i}
                  className="rounded-[6px] px-1 py-0.5"
                  style={{
                    backgroundColor: 'var(--color-diff-add-bg)',
                    color: 'var(--color-diff-add-text)',
                  }}
                >
                  {part.value}
                </mark>
              )
            }
            return <span key={i}>{part.value}</span>
          })}
        </p>
      </div>
    </div>
  )
}
