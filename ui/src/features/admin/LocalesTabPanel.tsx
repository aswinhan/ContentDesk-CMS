import { useState } from 'react'
import { ArrowRight, Globe2, Lock, Plus, ShieldAlert } from 'lucide-react'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton } from '@/design-system/primitives/PillButton'
import { RoundedModal } from '@/design-system/primitives/RoundedModal'
import { SpringSwitch } from '@/design-system/primitives/SpringSwitch'
import { cn } from '@/design-system/utils/cn'
import {
  useAddLocale,
  useUpdateLocale,
  type MasterLocale,
} from '@/features/admin/masterDataApi'

interface LocalesTabPanelProps {
  locales: MasterLocale[]
}

export function LocalesTabPanel({ locales }: LocalesTabPanelProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const addLocaleMutation = useAddLocale()
  const updateLocaleMutation = useUpdateLocale()

  const [newCode, setNewCode] = useState('')
  const [newName, setNewName] = useState('')
  const [newParentFallback, setNewParentFallback] = useState('')
  const [editingChainCode, setEditingChainCode] = useState<string | null>(null)
  const [editingChainParent, setEditingChainParent] = useState<string>('')
  const [confirmDisableLocale, setConfirmDisableLocale] = useState<MasterLocale | null>(null)

  const activeNonBaseLocales = locales.filter((l) => !l.isBase && l.isActive)

  const handleAddLocale = async (e: React.FormEvent) => {
    e.preventDefault()
    const code = newCode.trim()
    const name = newName.trim()
    if (!code || !name) return

    const chain =
      newParentFallback && newParentFallback !== code
        ? [newParentFallback, 'en-US']
        : ['en-US']

    try {
      await addLocaleMutation.mutateAsync({ code, name, fallbackChain: chain })
      pushToast({
        title: `Locale ${code} added`,
        description: `Fallback chain: ${code} → ${chain.join(' → ')}`,
        tone: 'success',
      })
      setNewCode('')
      setNewName('')
      setNewParentFallback('')
    } catch (err) {
      pushToast({
        title: 'Could not add locale',
        description: err instanceof Error ? err.message : 'Check locale code and try again.',
        tone: 'error',
      })
    }
  }

  const handleToggleLocale = async (locale: MasterLocale, nextActive: boolean) => {
    if (locale.isBase) return
    if (!nextActive && locale.isActive) {
      setConfirmDisableLocale(locale)
      return
    }
    try {
      await updateLocaleMutation.mutateAsync({ code: locale.code, isActive: nextActive })
      pushToast({
        title: `${locale.code} enabled`,
        description: `${locale.name} is now active for target localization.`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update locale.',
        tone: 'error',
      })
    }
  }

  const handleConfirmDisable = async () => {
    if (!confirmDisableLocale) return
    try {
      await updateLocaleMutation.mutateAsync({
        code: confirmDisableLocale.code,
        isActive: false,
      })
      pushToast({
        title: `${confirmDisableLocale.code} disabled`,
        description: `Requests will automatically fall back to ${confirmDisableLocale.fallbackChain.join(' → ')}.`,
        tone: 'warning',
      })
      setConfirmDisableLocale(null)
    } catch (err) {
      pushToast({
        title: 'Disable failed',
        description: err instanceof Error ? err.message : 'Unable to disable locale.',
        tone: 'error',
      })
    }
  }

  const handleSaveChain = async (locale: MasterLocale) => {
    const chain =
      editingChainParent && editingChainParent !== locale.code
        ? [editingChainParent, 'en-US']
        : ['en-US']
    try {
      await updateLocaleMutation.mutateAsync({
        code: locale.code,
        fallbackChain: chain,
      })
      pushToast({
        title: `Fallback updated for ${locale.code}`,
        description: `${locale.code} → ${chain.join(' → ')}`,
        tone: 'success',
      })
      setEditingChainCode(null)
    } catch (err) {
      pushToast({
        title: 'Could not update fallback chain',
        description: err instanceof Error ? err.message : 'Try again.',
        tone: 'error',
      })
    }
  }

  return (
    <div className="flex flex-col gap-5" data-testid="locales-tab-panel">
      {/* Add Target Locale Card */}
      <section className="rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-kpi-sky-bg text-kpi-sky-text">
              <Globe2 className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-[18px] font-semibold tracking-tight text-text-primary">
                Target Locales &amp; Fallback Resolution
              </h2>
              <p className="text-[13px] text-text-secondary">
                <code className="font-mono text-[12px] text-text-primary">en-US</code> is permanently locked as the mandatory base and universal terminal fallback for StaticText &amp; SVGs.
              </p>
            </div>
          </div>
          <span className="tabular-nums inline-flex h-8 items-center gap-1.5 rounded-full bg-surface-subtle px-3 text-[12px] font-semibold text-text-secondary">
            {locales.filter((l) => l.isActive).length} of {locales.length} active
          </span>
        </div>

        <form
          onSubmit={handleAddLocale}
          className="grid grid-cols-1 gap-3 rounded-[14px] border border-border-subtle bg-surface-subtle p-4 sm:grid-cols-[140px_1fr_1fr_auto] sm:items-end"
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-text-secondary">ISO Locale Code</span>
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="e.g. pl-PL"
              aria-label="New locale ISO code"
              className="h-10 rounded-[12px] border border-border-subtle bg-surface px-3 font-mono text-[13px] text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-text-secondary">Display Name</span>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Polish (Poland)"
              aria-label="New locale display name"
              className="h-10 rounded-[12px] border border-border-subtle bg-surface px-3 text-[13px] text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-text-secondary">
              Intermediate Fallback (before en-US)
            </span>
            <select
              value={newParentFallback}
              onChange={(e) => setNewParentFallback(e.target.value)}
              aria-label="Intermediate fallback locale"
              className="h-10 rounded-[12px] border border-border-subtle bg-surface px-3 text-[13px] text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            >
              <option value="">Direct to en-US</option>
              {activeNonBaseLocales.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.code} → en-US
                </option>
              ))}
            </select>
          </label>
          <PillButton
            type="submit"
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            loading={addLocaleMutation.isPending}
            disabled={!newCode.trim() || !newName.trim()}
          >
            Add Locale
          </PillButton>
        </form>
      </section>

      {/* Desktop Table */}
      <section className="hidden overflow-hidden rounded-[20px] border border-border-subtle bg-surface shadow-[var(--shadow-resting)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-wide text-text-secondary">
                <th className="px-5 py-3.5">Locale Code</th>
                <th className="px-5 py-3.5">Language / Region</th>
                <th className="px-5 py-3.5">Fallback Resolution Chain</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Enabled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {locales.map((locale) => {
                const isEditing = editingChainCode === locale.code
                return (
                  <tr
                    key={locale.code}
                    data-testid={`locale-row-${locale.code}`}
                    className="transition-colors hover:bg-surface-hover/50"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[12.5px] font-semibold',
                            locale.isBase
                              ? 'bg-chip-active-bg text-chip-active-text'
                              : 'border border-border-subtle bg-surface-subtle text-text-primary',
                          )}
                        >
                          {locale.code}
                          {locale.isBase && <Lock className="h-3 w-3" strokeWidth={1.75} />}
                        </span>
                        {locale.isBase && (
                          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-soft-text">
                            Mandatory Base
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[13.5px] font-medium text-text-primary">
                      {locale.name}
                    </td>
                    <td className="px-5 py-3.5">
                      {locale.isBase ? (
                        <span className="font-mono text-[12.5px] text-text-muted">
                          Base Source (No Fallback)
                        </span>
                      ) : isEditing ? (
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Fallback parent for ${locale.code}`}
                            value={editingChainParent}
                            onChange={(e) => setEditingChainParent(e.target.value)}
                            className="h-8 rounded-[10px] border border-border-strong bg-surface-subtle px-2.5 text-[12.5px] text-text-primary focus:border-primary focus:outline-none"
                          >
                            <option value="">Direct → en-US</option>
                            {locales
                              .filter((l) => !l.isBase && l.code !== locale.code)
                              .map((l) => (
                                <option key={l.code} value={l.code}>
                                  {l.code} → en-US
                                </option>
                              ))}
                          </select>
                          <PillButton
                            size="sm"
                            variant="primary"
                            loading={updateLocaleMutation.isPending}
                            onClick={() => void handleSaveChain(locale)}
                          >
                            Apply
                          </PillButton>
                          <PillButton
                            size="sm"
                            variant="secondary"
                            onClick={() => setEditingChainCode(null)}
                          >
                            Cancel
                          </PillButton>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="flex flex-wrap items-center gap-1 font-mono text-[12px] text-text-secondary">
                            <span className="font-semibold text-text-primary">{locale.code}</span>
                            {locale.fallbackChain.map((step) => (
                              <span key={step} className="inline-flex items-center gap-1">
                                <ArrowRight className="h-3 w-3 text-text-muted" strokeWidth={1.75} />
                                <span
                                  className={cn(
                                    'rounded-md px-1.5 py-0.5',
                                    step === 'en-US'
                                      ? 'bg-chip-active-bg/10 font-semibold text-text-primary'
                                      : 'bg-surface-subtle text-text-secondary',
                                  )}
                                >
                                  {step}
                                </span>
                              </span>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingChainCode(locale.code)
                              setEditingChainParent(
                                locale.fallbackChain.find((c) => c !== 'en-US') ?? '',
                              )
                            }}
                            className="cursor-pointer rounded-full px-2 py-0.5 text-[11.5px] font-semibold text-primary hover:bg-brand-soft"
                          >
                            Edit chain
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold',
                          locale.isActive
                            ? 'bg-kpi-mint-bg text-kpi-mint-text'
                            : 'bg-surface-hover text-text-muted',
                        )}
                      >
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            locale.isActive ? 'bg-status-published' : 'bg-status-missing',
                          )}
                        />
                        {locale.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {locale.isBase && (
                          <span className="text-[11px] font-medium text-text-muted">Locked</span>
                        )}
                        <SpringSwitch
                          checked={locale.isActive}
                          disabled={locale.isBase || updateLocaleMutation.isPending}
                          aria-label={`Toggle ${locale.code} active`}
                          onCheckedChange={(checked) => void handleToggleLocale(locale, checked)}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobile Cards */}
      <div className="flex flex-col gap-3 md:hidden">
        {locales.map((locale) => (
          <div
            key={locale.code}
            className="flex flex-col gap-3 rounded-[16px] border border-border-subtle bg-surface p-4 shadow-[var(--shadow-resting)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[13px] font-semibold text-text-primary">
                  {locale.code}
                </span>
                {locale.isBase && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-chip-active-bg px-2 py-0.5 text-[11px] font-semibold text-chip-active-text">
                    <Lock className="h-3 w-3" strokeWidth={1.75} />
                    Mandatory Base
                  </span>
                )}
              </div>
              <SpringSwitch
                checked={locale.isActive}
                disabled={locale.isBase}
                aria-label={`Toggle ${locale.code} mobile`}
                onCheckedChange={(checked) => void handleToggleLocale(locale, checked)}
              />
            </div>
            <div className="text-[13px] text-text-secondary">{locale.name}</div>
            {!locale.isBase && (
              <div className="font-mono text-[12px] text-text-muted">
                Chain: {locale.code} → {locale.fallbackChain.join(' → ')}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Confirmation Modal before disabling an active locale */}
      <RoundedModal
        open={Boolean(confirmDisableLocale)}
        onOpenChange={(open) => {
          if (!open) setConfirmDisableLocale(null)
        }}
        title={`Disable locale ${confirmDisableLocale?.code ?? ''}?`}
        subtitle="Disabling an active locale pauses target translation workflows and routes runtime delivery to its fallback chain."
        footer={
          <>
            <PillButton variant="secondary" onClick={() => setConfirmDisableLocale(null)}>
              Cancel
            </PillButton>
            <PillButton
              variant="primary"
              loading={updateLocaleMutation.isPending}
              onClick={() => void handleConfirmDisable()}
            >
              Confirm Disable
            </PillButton>
          </>
        }
      >
        <div className="flex items-start gap-3 rounded-[14px] bg-kpi-peach-bg p-4 text-kpi-peach-text">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} />
          <div className="text-[13px] leading-relaxed">
            Existing translations for{' '}
            <code className="font-mono font-semibold">{confirmDisableLocale?.code}</code> remain
            preserved in the database, but delivery APIs will resolve to{' '}
            <code className="font-mono font-semibold">
              {confirmDisableLocale?.fallbackChain.join(' → ')}
            </code>{' '}
            until re-enabled.
          </div>
        </div>
      </RoundedModal>
    </div>
  )
}
