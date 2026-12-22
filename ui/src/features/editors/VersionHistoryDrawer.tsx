import { History, RotateCcw, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { PillButton, StatusPill } from '@/design-system/primitives'
import type { StaticTextVersionRecord } from '@/features/editors/staticTextEditorApi'

export interface VersionHistoryDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  keyPath: string
  versions: StaticTextVersionRecord[]
  onRestoreToDraft: (version: StaticTextVersionRecord) => void
}

export function VersionHistoryDrawer({
  open,
  onOpenChange,
  keyPath,
  versions,
  onRestoreToDraft,
}: VersionHistoryDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 backdrop-blur-[4px]"
            style={{ backgroundColor: 'var(--color-scrim)' }}
          />

          <motion.aside
            role="dialog"
            aria-label="Version History"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-full w-full max-w-[440px] flex-col rounded-l-[24px] border-l border-border-subtle bg-surface-elevated shadow-[var(--shadow-modal)]"
          >
            <header className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-kpi-sky-bg text-kpi-sky-text">
                  <History className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[17px] font-semibold text-text-primary">Version History</h2>
                  <p className="truncate font-mono text-[12px] text-text-secondary">{keyPath}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Version History"
                onClick={() => onOpenChange(false)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </header>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-6">
              {versions.map((ver) => (
                <article
                  key={ver.version}
                  className="flex flex-col gap-2.5 rounded-[16px] border border-border-subtle bg-surface-subtle p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums rounded-full bg-chip-active-bg px-2.5 py-0.5 font-mono text-[11px] font-semibold text-chip-active-text">
                        v{ver.version}
                      </span>
                      <StatusPill status={ver.status === 'missing' ? 'fallback' : ver.status} />
                    </div>
                    <span className="tabular-nums font-mono text-[11px] text-text-muted">
                      {ver.timestamp}
                    </span>
                  </div>

                  <p className="text-[12.5px] font-medium text-text-primary">{ver.reason}</p>
                  <p className="rounded-[10px] border border-border-subtle bg-surface px-3 py-2 text-[12px] text-text-secondary">
                    {ver.enUsValue}
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11.5px] text-text-muted">By {ver.actor}</span>
                    <PillButton
                      variant="secondary"
                      size="sm"
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      onClick={() => {
                        onRestoreToDraft(ver)
                        onOpenChange(false)
                      }}
                    >
                      Restore to Draft
                    </PillButton>
                  </div>
                </article>
              ))}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
