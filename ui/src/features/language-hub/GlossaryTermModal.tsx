import { useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { BookOpen, Check, ChevronDown, Lock, Search, X } from 'lucide-react'
import { useAuth } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton, RoundedModal } from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  useCreateGlossaryTerm,
  type GlossaryEntryRecord,
} from '@/features/language-hub/languageHubApi'
import { mockDb, mockProjects } from '@/mocks/db'

export interface GlossaryTermModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultProjectId: string
}

export function GlossaryTermModal({
  open,
  onOpenChange,
  defaultProjectId,
}: GlossaryTermModalProps) {
  const { user } = useAuth()
  const pushToast = useUiShellStore((s) => s.pushToast)
  const createMutation = useCreateGlossaryTerm()

  const isAdmin = user?.roleName === 'Admin'
  const initialScope = (
    isAdmin ? 'global' : defaultProjectId
  ) as GlossaryEntryRecord['scope']

  const [term, setTerm] = useState('')
  const [ruleType, setRuleType] =
    useState<GlossaryEntryRecord['ruleType']>('approved_equivalent')
  const [scope, setScope] = useState<GlossaryEntryRecord['scope']>(initialScope)
  const [selectedLocales, setSelectedLocales] = useState<string[]>(['de-DE', 'fr-FR'])
  const [localeValues, setLocaleValues] = useState<Record<string, string>>({})
  const [forbiddenReplacement, setForbiddenReplacement] = useState('')
  const [localePickerOpen, setLocalePickerOpen] = useState(false)
  const [localeSearch, setLocaleSearch] = useState('')
  const [domain, setDomain] = useState('Drives')

  const availableLocales = useMemo(() => {
    const active = mockDb.masterData.locales.filter((l) => l.enabled && l.code !== 'en-US')
    if (scope === 'global') return active
    const project = mockProjects.find((p) => p.id === scope)
    if (!project) return active
    return active.slice(0, Math.max(1, project.localeCount))
  }, [scope])

  const filteredAvailableLocales = useMemo(() => {
    const q = localeSearch.trim().toLowerCase()
    if (!q) return availableLocales
    return availableLocales.filter(
      (l) => l.code.toLowerCase().includes(q) || l.name.toLowerCase().includes(q),
    )
  }, [availableLocales, localeSearch])

  const isVerbatimRule = ruleType === 'non_translatable' || ruleType === 'protected_symbol'
  const isForbiddenRule = ruleType === 'forbidden'

  const effectiveSelectedLocales = useMemo(() => {
    const validCodes = new Set(availableLocales.map((l) => l.code))
    return selectedLocales.filter((code) => validCodes.has(code))
  }, [availableLocales, selectedLocales])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setTerm('')
      setRuleType('approved_equivalent')
      setScope(initialScope)
      setSelectedLocales(['de-DE', 'fr-FR'])
      setLocaleValues({})
      setForbiddenReplacement('')
      setLocalePickerOpen(false)
      setLocaleSearch('')
      setDomain('Drives')
    }
    onOpenChange(nextOpen)
  }

  const handleRuleTypeChange = (nextRule: GlossaryEntryRecord['ruleType']) => {
    setRuleType(nextRule)
    if (nextRule === 'non_translatable' || nextRule === 'protected_symbol') {
      setSelectedLocales(availableLocales.map((l) => l.code))
    }
  }

  const toggleLocale = (code: string) => {
    setSelectedLocales((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    )
  }

  const selectAllLocales = () => {
    setSelectedLocales(availableLocales.map((l) => l.code))
  }

  const clearAllLocales = () => {
    setSelectedLocales([])
  }

  const isGlobalBlocked = scope === 'global' && !isAdmin
  const hasAnyLocaleValue = effectiveSelectedLocales.some(
    (code) => (localeValues[code] ?? '').trim().length > 0,
  )

  const canSubmit =
    term.trim().length >= 2 &&
    !isGlobalBlocked &&
    !createMutation.isPending &&
    (isVerbatimRule
      ? effectiveSelectedLocales.length > 0
      : isForbiddenRule
        ? forbiddenReplacement.trim().length > 0
        : effectiveSelectedLocales.length > 0 && hasAnyLocaleValue)

  const handleSubmit = async () => {
    if (!canSubmit) return
    const equivalents: Record<string, string> = {}

    if (isVerbatimRule) {
      for (const code of effectiveSelectedLocales) {
        equivalents[code] = term.trim()
      }
    } else {
      for (const code of effectiveSelectedLocales) {
        const val = (localeValues[code] ?? '').trim()
        if (val) {
          equivalents[code] = val
        }
      }
    }

    const firstEquivalent = Object.values(equivalents)[0]
    const preferredTranslation = isVerbatimRule
      ? term.trim()
      : isForbiddenRule
        ? forbiddenReplacement.trim()
        : firstEquivalent ?? term.trim()

    try {
      const created = await createMutation.mutateAsync({
        term: term.trim(),
        ruleType,
        scope,
        preferredTranslation,
        equivalents,
        domain: domain.trim() || 'General',
      })
      pushToast({
        title: `Added "${created.term}" to Glossary`,
        description: `Scope: ${created.scopeLabel}`,
        tone: 'success',
      })
      handleOpenChange(false)
    } catch (err) {
      pushToast({
        title: 'Unable to add glossary term',
        description: err instanceof Error ? err.message : 'Request failed.',
        tone: 'error',
      })
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={handleOpenChange}
      maxWidthClass="md:max-w-[620px]"
      title="Add Glossary Term"
      subtitle="Define corporate or project-override terminology rules injected into StaticText AI runs."
      icon={<BookOpen className="h-5 w-5" strokeWidth={1.75} />}
      footer={
        <div className="flex w-full items-center justify-end gap-2.5">
          <PillButton variant="secondary" size="md" onClick={() => handleOpenChange(false)}>
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            size="md"
            disabled={!canSubmit}
            onClick={() => void handleSubmit()}
          >
            {createMutation.isPending ? 'Saving...' : 'Save Glossary Term'}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="glossary-term-input"
            className="text-[12.5px] font-semibold text-text-primary"
          >
            Source Term (en-US) <span className="text-primary">*</span>
          </label>
          <input
            id="glossary-term-input"
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="e.g., Regenerative Braking"
            className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 text-[13px] text-text-primary focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="glossary-rule-type"
              className="text-[12.5px] font-semibold text-text-primary"
            >
              Rule Type
            </label>
            <select
              id="glossary-rule-type"
              value={ruleType}
              onChange={(e) =>
                handleRuleTypeChange(e.target.value as GlossaryEntryRecord['ruleType'])
              }
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-text-primary focus:border-border-strong focus:outline-none"
            >
              <option value="approved_equivalent">Approved Equivalent</option>
              <option value="non_translatable">Non-Translatable (Locked)</option>
              <option value="protected_symbol">Protected Symbol</option>
              <option value="forbidden">Forbidden Term</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="glossary-scope-select"
              className="text-[12.5px] font-semibold text-text-primary"
            >
              Scope
            </label>
            <select
              id="glossary-scope-select"
              value={scope}
              onChange={(e) => setScope(e.target.value as GlossaryEntryRecord['scope'])}
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-text-primary focus:border-border-strong focus:outline-none"
            >
              <option value="global" disabled={!isAdmin}>
                Global Corporate Base {!isAdmin ? '(Admin Only)' : ''}
              </option>
              {mockProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} Override
                </option>
              ))}
            </select>
          </div>
        </div>

        {!isAdmin && (
          <div className="flex items-center gap-2 rounded-[12px] bg-kpi-sky-bg px-3 py-2 text-[12px] text-kpi-sky-text">
            <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>Global Corporate Base terms are Admin-only. You can add Project Overrides.</span>
          </div>
        )}

        {/* Forbidden Rule: Approved Replacement (en-US) */}
        {isForbiddenRule && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="glossary-forbidden-replacement"
              className="text-[12.5px] font-semibold text-text-primary"
            >
              Approved Replacement (en-US) <span className="text-primary">*</span>
            </label>
            <input
              id="glossary-forbidden-replacement"
              type="text"
              value={forbiddenReplacement}
              onChange={(e) => setForbiddenReplacement(e.target.value)}
              placeholder="e.g., Variable Speed Drive"
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 text-[13px] text-text-primary focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>
        )}

        {/* Dynamic Searchable Target Languages Multi-Select */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-text-primary">
              Target Languages ({effectiveSelectedLocales.length} selected)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllLocales}
                className="cursor-pointer text-[11.5px] font-semibold text-primary hover:underline"
              >
                Select All Locales
              </button>
              <span className="text-text-muted" aria-hidden="true">
                •
              </span>
              <button
                type="button"
                onClick={clearAllLocales}
                className="cursor-pointer text-[11.5px] font-semibold text-text-secondary hover:text-text-primary hover:underline"
              >
                Clear All
              </button>
            </div>
          </div>

          <Popover.Root open={localePickerOpen} onOpenChange={setLocalePickerOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label="Select Target Languages"
                className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 text-[13px] text-text-primary transition-colors hover:border-border-strong focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
                <span className="truncate">
                  {effectiveSelectedLocales.length === 0
                    ? 'Choose target locales...'
                    : `${effectiveSelectedLocales.length} locale${effectiveSelectedLocales.length === 1 ? '' : 's'} selected (${effectiveSelectedLocales.slice(0, 3).join(', ')}${effectiveSelectedLocales.length > 3 ? '...' : ''})`}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.75} />
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="start"
                sideOffset={6}
                className="z-[60] w-[320px] rounded-[16px] border border-border-subtle bg-surface-elevated p-2.5 shadow-[var(--shadow-floating)]"
              >
                <div className="relative mb-2">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    value={localeSearch}
                    onChange={(e) => setLocaleSearch(e.target.value)}
                    placeholder="Search locales (e.g. de-DE, Japanese)..."
                    className="h-8 w-full rounded-[10px] border border-border-subtle bg-surface-subtle pr-2.5 pl-8 text-[12px] text-text-primary focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="max-h-48 overflow-y-auto pr-1">
                  {filteredAvailableLocales.map((loc) => {
                    const checked = effectiveSelectedLocales.includes(loc.code)
                    return (
                      <button
                        key={loc.code}
                        type="button"
                        onClick={() => toggleLocale(loc.code)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-1.5 text-left text-[12.5px] transition-colors hover:bg-surface-hover"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-[11.5px] font-semibold text-text-primary">
                            {loc.code}
                          </span>
                          <span className="truncate text-text-secondary">{loc.name}</span>
                        </div>
                        <span
                          className={cn(
                            'flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border',
                            checked
                              ? 'border-primary bg-primary text-on-primary'
                              : 'border-border-strong bg-surface',
                          )}
                        >
                          {checked && <Check className="h-3 w-3" strokeWidth={2.5} />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          {effectiveSelectedLocales.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {effectiveSelectedLocales.map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-subtle px-2.5 py-0.5 font-mono text-[11px] font-semibold text-text-primary"
                >
                  <span>{code}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${code}`}
                    onClick={() => toggleLocale(code)}
                    className="cursor-pointer rounded-full p-0.5 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Rule-Type-Aware Per-Locale Inputs */}
        {isVerbatimRule ? (
          <div className="rounded-[14px] border border-border-subtle bg-kpi-mint-bg/60 p-3.5 text-[12.5px] font-medium text-kpi-mint-text">
            Preserved verbatim across all selected locales ({effectiveSelectedLocales.length}{' '}
            active).
          </div>
        ) : (
          effectiveSelectedLocales.length > 0 && (
            <div className="grid max-h-56 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {effectiveSelectedLocales.map((code) => {
                const localeMeta = availableLocales.find((l) => l.code === code)
                return (
                  <div key={code} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-1">
                      <label
                        htmlFor={`glossary-locale-${code}`}
                        className="text-[12px] font-semibold text-text-secondary"
                      >
                        <span className="font-mono text-text-primary">{code}</span>
                        {localeMeta ? ` • ${localeMeta.name}` : ''}
                      </label>
                    </div>
                    <input
                      id={`glossary-locale-${code}`}
                      type="text"
                      value={localeValues[code] ?? ''}
                      onChange={(e) =>
                        setLocaleValues((prev) => ({ ...prev, [code]: e.target.value }))
                      }
                      placeholder={
                        isForbiddenRule
                          ? `Optional ${code} replacement...`
                          : `${code} equivalent...`
                      }
                      className="h-9 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[12.5px] text-text-primary focus:border-border-strong focus:bg-surface focus:outline-none"
                    />
                  </div>
                )
              })}
            </div>
          )
        )}
      </div>
    </RoundedModal>
  )
}
