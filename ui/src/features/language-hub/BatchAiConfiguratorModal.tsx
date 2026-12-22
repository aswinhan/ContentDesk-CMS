import { useMemo, useState } from 'react'
import { BookOpen, Check, Lock, ShieldAlert, Sparkles } from 'lucide-react'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton, RoundedModal, SpringSwitch } from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  useCentralBatchAiTranslate,
  useGlossaryTerms,
} from '@/features/language-hub/languageHubApi'
import { mockEnvironments, mockProjects } from '@/mocks/db'

export interface BatchAiConfiguratorModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  projectId: string
  envId: string
  containerId: string
  containerSlug: string
  targetLocales: string[]
  selectedKeyIds: string[]
  totalKeysCount: number
  requiresHotfixReason: boolean
  environmentName: string
  onJobStarted: (jobId: string) => void
}

export function BatchAiConfiguratorModal({
  open,
  onOpenChange,
  title = 'Batch AI Translation',
  projectId,
  envId,
  containerId,
  containerSlug,
  targetLocales,
  selectedKeyIds,
  totalKeysCount,
  requiresHotfixReason,
  environmentName,
  onJobStarted,
}: BatchAiConfiguratorModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const batchAiMutation = useCentralBatchAiTranslate()
  const glossaryQuery = useGlossaryTerms(projectId, 'all', '')

  const defaultSelected = useMemo(() => targetLocales.slice(0, 5), [targetLocales])
  const [selectedLocales, setSelectedLocales] = useState<string[]>(defaultSelected)
  const [tone, setTone] = useState<'less_formal' | 'technical' | 'more_formal'>('technical')
  const [overwriteExisting, setOverwriteExisting] = useState(false)
  const [hotfixReason, setHotfixReason] = useState('')

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSelectedLocales(defaultSelected)
      setTone('technical')
      setOverwriteExisting(false)
      setHotfixReason('')
    }
    onOpenChange(nextOpen)
  }

  const toggleLocale = (locale: string) => {
    setSelectedLocales((prev) =>
      prev.includes(locale) ? prev.filter((l) => l !== locale) : [...prev, locale],
    )
  }

  const projectName = mockProjects.find((p) => p.id === projectId)?.name ?? projectId
  const envName = mockEnvironments.find((e) => e.id === envId)?.name ?? environmentName

  const keyCount = selectedKeyIds.length > 0 ? selectedKeyIds.length : totalKeysCount
  const localeCount = selectedLocales.length
  const totalSegments = keyCount * localeCount
  const estimatedChars = totalSegments * 52

  const matchedGlossaryChips = useMemo(() => {
    const items = (glossaryQuery.data?.items ?? []).filter(
      (g) => g.enabled && !g.overriddenByProject,
    )
    if (items.length === 0) {
      return [
        { id: 'chip-1', label: '"Zelda" → Locked' },
        { id: 'chip-2', label: '"Drive Sizing" → "Antriebsauslegung" (DE)' },
        { id: 'chip-3', label: '"λ, 2π" → Verbatim' },
      ]
    }
    return items.slice(0, 3).map((g) => ({
      id: g.id,
      label:
        g.ruleType === 'non_translatable'
          ? `"${g.term}" → Locked`
          : g.ruleType === 'protected_symbol'
            ? `"${g.term}" → Verbatim`
            : `"${g.term}" → "${g.preferredTranslation}"`,
    }))
  }, [glossaryQuery.data?.items])

  const canSubmit =
    localeCount > 0 &&
    (!requiresHotfixReason || hotfixReason.trim().length > 0) &&
    !batchAiMutation.isPending

  const handleStart = async () => {
    if (!canSubmit) return
    try {
      const res = await batchAiMutation.mutateAsync({
        projectId,
        envId,
        containerId,
        keyIds: selectedKeyIds,
        targetLocales: selectedLocales,
        tone,
        overwriteExisting,
        hotfixReason: requiresHotfixReason ? hotfixReason.trim() : undefined,
      })
      onJobStarted(res.jobId)
      handleOpenChange(false)
    } catch (err) {
      pushToast({
        title: 'Batch AI could not start',
        description: err instanceof Error ? err.message : 'Unable to queue translation job.',
        tone: 'error',
      })
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      subtitle="Central Corporate AI Engine • Deterministic symbol & glossary guardrails"
      icon={<Sparkles className="h-5 w-5" strokeWidth={1.75} />}
      maxWidthClass="md:max-w-[580px]"
      footer={
        <div className="flex w-full items-center justify-between gap-2.5">
          <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-text-secondary">
            StaticText Only • Async
          </span>
          <div className="flex items-center gap-2">
            <PillButton
              variant="secondary"
              size="md"
              onClick={() => handleOpenChange(false)}
              disabled={batchAiMutation.isPending}
            >
              Cancel
            </PillButton>
            <PillButton
              variant="primary"
              size="md"
              onClick={() => void handleStart()}
              disabled={!canSubmit}
              leftIcon={<Sparkles className="h-4 w-4" strokeWidth={1.75} />}
            >
              {batchAiMutation.isPending
                ? 'Queueing...'
                : `Translate ${totalSegments} Segments`}
            </PillButton>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {requiresHotfixReason && (
          <div className="flex items-start gap-2.5 rounded-[14px] border border-primary/25 border-l-4 border-l-primary bg-brand-soft p-3 text-brand-soft-text">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
            <div className="text-[12.5px] leading-[1.45]">
              <p className="font-semibold">
                Active Production (<span className="font-mono">{envName}</span>)
              </p>
              <p className="mt-0.5 opacity-90">
                Batch AI drafts in Active Production require a mandatory Hotfix Reason.
              </p>
            </div>
          </div>
        )}

        {/* Summary Strip */}
        <div className="rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5">
          <p className="text-[13px] font-semibold text-text-primary">
            <span className="tabular-nums">{keyCount}</span> selected key
            {keyCount === 1 ? '' : 's'} in{' '}
            <span className="font-mono text-[12px]">
              {projectName} &gt; {envName} &gt; {containerSlug}
            </span>
          </p>
          <p className="mt-0.5 text-[12px] text-text-secondary">
            Central Corporate AI Engine active (managed by Admin) • 100% Translation Memory matches
            auto-skipped.
          </p>
        </div>

        {/* Section 1 — Target Locales */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-text-primary">
              1. Target Locales ({localeCount} / {targetLocales.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedLocales(targetLocales)}
                className="cursor-pointer text-[12px] font-semibold text-primary hover:underline"
              >
                Select All
              </button>
              <span className="text-text-muted">/</span>
              <button
                type="button"
                onClick={() => setSelectedLocales([])}
                className="cursor-pointer text-[12px] font-medium text-text-secondary hover:text-text-primary"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-[14px] border border-border-subtle bg-surface-subtle p-3">
            {targetLocales.map((locale) => {
              const active = selectedLocales.includes(locale)
              return (
                <button
                  key={locale}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleLocale(locale)}
                  className={cn(
                    'inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-3 font-mono text-[12px] font-medium transition-colors',
                    active
                      ? 'bg-chip-active-bg text-chip-active-text'
                      : 'border border-border-subtle bg-surface text-text-secondary hover:bg-surface-hover hover:text-text-primary',
                  )}
                >
                  <span>{locale}</span>
                  {active && <Check className="h-3 w-3" strokeWidth={2.25} />}
                </button>
              )
            })}
          </div>
        </div>

        {/* Section 2 — Tone & Formality */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-semibold text-text-primary">
            2. Tone & Formality
          </span>
          <div
            role="group"
            aria-label="Tone and Formality"
            className="flex flex-wrap gap-1 rounded-[14px] border border-border-subtle bg-surface-subtle p-1"
          >
            {(
              [
                { id: 'less_formal', label: 'Less Formal' },
                { id: 'technical', label: 'Technical / Standard' },
                { id: 'more_formal', label: 'More Formal (Sie/Vous)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={tone === opt.id}
                onClick={() => setTone(opt.id)}
                className={cn(
                  'h-8 flex-1 cursor-pointer rounded-full px-2.5 text-[12px] font-semibold whitespace-nowrap transition-colors',
                  tone === opt.id
                    ? 'bg-chip-active-bg text-chip-active-text'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Section 3 — Active Deterministic Guardrails */}
        <div className="flex flex-col gap-2">
          <span className="text-[12.5px] font-semibold text-text-primary">
            3. Active Deterministic Guardrails
          </span>

          <div className="flex items-start gap-2.5 rounded-[14px] bg-kpi-sky-bg p-3 text-[12px] text-kpi-sky-text">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <div>
              <p className="font-semibold">
                Protected Symbols, Formulas & Placeholders Enforced
              </p>
              <p className="mt-0.5 opacity-90">
                Preserves <span className="font-mono">π, λ, Ω, Δ</span>, HTML tags, and{' '}
                <span className="font-mono">{'{variables}'}</span> verbatim with 1 auto-repair
                retry at <span className="font-mono">Temp=0</span>.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-[14px] bg-kpi-mint-bg p-3 text-[12px] text-kpi-mint-text">
            <div className="flex items-center gap-2 font-semibold">
              <BookOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Live Glossary Substitution Guarantee (Global + Project Overrides)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {matchedGlossaryChips.map((chip) => (
                <span
                  key={chip.id}
                  className="rounded-full bg-surface/85 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-kpi-mint-text"
                >
                  {chip.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Section 4 — Pre-Run Estimation & Governance Notice */}
        <div className="flex flex-col gap-2 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5">
          <p
            data-testid="batch-ai-estimation"
            className="tabular-nums font-mono text-[12px] font-semibold text-text-primary"
          >
            {keyCount} keys × {localeCount} locales = {totalSegments} segments • ~
            {estimatedChars.toLocaleString()} estimated characters
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-kpi-peach-bg px-3 py-1 text-[11.5px] font-semibold text-kpi-peach-text">
              Lands as AI Draft → LQA Review Queue (Never auto-published)
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-text-secondary">Overwrite existing</span>
              <SpringSwitch
                checked={overwriteExisting}
                onCheckedChange={setOverwriteExisting}
                aria-label="Overwrite existing translations"
              />
            </div>
          </div>
        </div>

        {requiresHotfixReason && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="batch-ai-hotfix-reason"
              className="text-[12.5px] font-semibold text-text-primary"
            >
              Hotfix Reason <span className="text-primary">*</span>
            </label>
            <input
              id="batch-ai-hotfix-reason"
              type="text"
              value={hotfixReason}
              onChange={(e) => setHotfixReason(e.target.value)}
              placeholder="e.g., INC-4902: Populate missing ja-JP drafts in prod-v2"
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>
        )}
      </div>
    </RoundedModal>
  )
}
