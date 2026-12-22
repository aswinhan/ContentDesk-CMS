import type { ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '@/design-system/utils/cn'

export interface RoundedModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  subtitle?: string
  icon?: ReactNode
  footer?: ReactNode
  maxWidthClass?: string
  children: ReactNode
}

export function RoundedModal({
  open,
  onOpenChange,
  title,
  subtitle,
  icon,
  footer,
  maxWidthClass = 'md:max-w-[560px]',
  children,
}: RoundedModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-50 backdrop-blur-[5px]"
                style={{ backgroundColor: 'var(--color-scrim)' }}
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 16 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'fixed inset-x-0 bottom-0 z-50 flex max-h-[90vh] w-full flex-col overflow-hidden bg-surface-elevated text-text-primary shadow-[var(--shadow-modal)] focus:outline-none',
                  'rounded-t-[24px] border border-border-subtle md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px]',
                  maxWidthClass,
                )}
              >
                {/* Mobile Bottom-Sheet Drag Handle */}
                <div className="flex justify-center pt-2.5 md:hidden" aria-hidden="true">
                  <div className="h-1 w-10 rounded-full bg-border-strong" />
                </div>

                {/* Sticky Header */}
                <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border-subtle px-6 py-5">
                  <div className="flex items-start gap-3">
                    {icon && (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-brand-soft-text">
                        {icon}
                      </div>
                    )}
                    <div className="flex flex-col gap-0.5">
                      <Dialog.Title className="text-[18px] font-semibold leading-[1.35] tracking-[-0.015em] text-text-primary">
                        {title}
                      </Dialog.Title>
                      {subtitle && (
                        <Dialog.Description className="text-[13px] leading-[1.45] text-text-secondary">
                          {subtitle}
                        </Dialog.Description>
                      )}
                    </div>
                  </div>

                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close modal"
                      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface-subtle text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                    >
                      <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </header>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

                {/* Sticky Footer */}
                {footer && (
                  <footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-border-subtle bg-surface-subtle/50 px-6 py-4">
                    {footer}
                  </footer>
                )}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
