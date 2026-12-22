import { AlertTriangle, ArrowRightLeft } from 'lucide-react'
import { motion } from 'motion/react'
import { PillButton } from '@/design-system/primitives/PillButton'
import { cn } from '@/design-system/utils/cn'

export interface LiveHotfixBannerProps {
  environmentName: string
  onSwitchToStage?: () => void
  detailed?: boolean
  className?: string
}

export function LiveHotfixBanner({
  environmentName,
  onSwitchToStage,
  detailed = false,
  className,
}: LiveHotfixBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      role="alert"
      className={cn(
        'sticky top-2 z-20 flex flex-col justify-between gap-3 rounded-[14px] border border-primary/20 border-l-4 border-l-primary bg-brand-soft px-4 py-3 text-brand-soft-text shadow-[var(--shadow-resting)] sm:flex-row sm:items-center',
        className,
      )}
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
        <p className="text-[13px] font-semibold leading-[1.45]">
          {detailed ? (
            <>
              Live Production Environment (<span className="font-mono">{environmentName}</span>) —
              Admin/Manager Emergency Hotfix Mode Active. Direct edits affect live API consumers
              immediately and require a mandatory Hotfix Reason logged to the SHA-256 Activity
              Audit Trail.
            </>
          ) : (
            <>
              Live Production (<span className="font-mono">{environmentName}</span>) • Direct edits
              require a mandatory Hotfix Reason on save.
            </>
          )}
        </p>
      </div>
      {onSwitchToStage && (
        <PillButton
          variant={detailed ? 'secondary' : 'red-outline'}
          size="sm"
          leftIcon={<ArrowRightLeft className="h-3.5 w-3.5" strokeWidth={1.75} />}
          onClick={onSwitchToStage}
          className={cn(
            'shrink-0',
            detailed && 'bg-surface text-text-primary hover:bg-surface-hover',
          )}
        >
          Switch to stage
        </PillButton>
      )}
    </motion.div>
  )
}
