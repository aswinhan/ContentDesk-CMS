import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  History,
  Lock,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import {
  RequireScope,
  useIsActiveProduction,
  usePermissions,
} from '@/core/auth/AuthProvider'
import { useAsyncJobTracker } from '@/core/jobs/useAsyncJobTracker'
import { runDeterministicRuleQa, type QaViolation } from '@/core/qa/deterministicRuleQa'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import {
  LiveHotfixBanner,
  PillButton,
  ProtectedTokenText,
  RoundedModal,
  SkeletonShimmer,
  StatusPill,
} from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import { BatchAiConfiguratorModal } from '@/features/containers/BatchAiConfiguratorModal'
import {
  extractProtectedTokens,
  type ContentStatusKind,
} from '@/features/containers/staticTextApi'
import { LiveHotfixConfirmationModal } from '@/features/editors/LiveHotfixConfirmationModal'
import { RichTextTiptapEditor, sanitizeRichHtml } from '@/features/editors/RichTextTiptapEditor'
import {
  applySafeQaFix,
  useCheckStaticTextKey,
  useSaveStaticTextKey,
  useStaticTextDetail,
  type StaticTextDetailData,
} from '@/features/editors/staticTextEditorApi'
import { VersionHistoryDrawer } from '@/features/editors/VersionHistoryDrawer'
import { mockEnvironments, mockTargetLocales12 } from '@/mocks/db'

interface LocalTranslationDraft {
  locale: string
  value: string
  status: ContentStatusKind
  lqaConfidence?: number
  updatedBy?: string
  updatedAt?: string
}

function StaticTextEditorInner({
  projectId,
  envId,
  containerId,
  keyId,
  detail,
  isNew,
}: {
  projectId: string
  envId: string
  containerId: string
  keyId: string
  detail: StaticTextDetailData | null
  isNew: boolean
}) {
  const navigate = useNavigate()
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const pushToast = useUiShellStore((s) => s.pushToast)

  const env = mockEnvironments.find((e) => e.id === envId) ?? mockEnvironments[0]!
  const stageEnv =
    mockEnvironments.find(
      (e) => e.projectId === projectId && e.name.toLowerCase() === 'stage',
    ) ?? mockEnvironments.find((e) => e.projectId === projectId && !e.isActiveProduction)

  const isActiveProd = Boolean(env?.isActiveProduction)
  const { canHotfix, requiresHotfixReason } = useIsActiveProduction(isActiveProd)

  const targetLocales = useMemo(
    () => detail?.targetLocales ?? [...mockTargetLocales12],
    [detail?.targetLocales],
  )
  const forbiddenTerms = useMemo(
    () => detail?.forbiddenTerms ?? [],
    [detail?.forbiddenTerms],
  )

  const [keyPath, setKeyPath] = useState(detail?.key.keyPath ?? '')
  const [translatorNotes, setTranslatorNotes] = useState(detail?.key.translatorNotes ?? '')
  const [maxLength, setMaxLength] = useState<number>(detail?.key.maxLength ?? 75)
  const [formatMode, setFormatMode] = useState<'plain' | 'richtext'>(
    detail?.key.formatMode ?? 'plain',
  )
  const [enUsValue, setEnUsValue] = useState(detail?.key.enUsValue ?? '')
  const [translations, setTranslations] = useState<Record<string, LocalTranslationDraft>>(() => {
    const init: Record<string, LocalTranslationDraft> = {}
    for (const loc of targetLocales) {
      const existing = detail?.key.translations[loc]
      init[loc] = existing
        ? { ...existing }
        : { locale: loc, value: '', status: 'missing' }
    }
    return init
  })

  // Debounced values for 120ms live Rule QA recomputation
  const [debouncedEnUs, setDebouncedEnUs] = useState(enUsValue)
  const [debouncedTranslations, setDebouncedTranslations] = useState(translations)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedEnUs(enUsValue)
      setDebouncedTranslations(translations)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [enUsValue, translations])

  const [mobilePane, setMobilePane] = useState<'source' | 'targets'>('source')
  const [targetFilter, setTargetFilter] = useState<'all' | 'flagged' | 'missing'>('all')
  const [copiedKey, setCopiedKey] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [batchAiOpen, setBatchAiOpen] = useState(false)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  const [hotfixModalState, setHotfixModalState] = useState<{
    open: boolean
    sendToLqa: boolean
  }>({ open: false, sendToLqa: false })
  const [unsavedGuardOpen, setUnsavedGuardOpen] = useState(false)

  useAsyncJobTracker(activeJobId)

  const checkKeyQuery = useCheckStaticTextKey(projectId, envId, containerId, keyPath, isNew)
  const saveMutation = useSaveStaticTextKey()

  const isDirty = useMemo(() => {
    if (isNew) {
      return keyPath.trim().length > 0 || enUsValue.trim().length > 0
    }
    if (!detail) return false
    if (enUsValue !== detail.key.enUsValue) return true
    if (translatorNotes !== (detail.key.translatorNotes ?? '')) return true
    if (maxLength !== detail.key.maxLength) return true
    if (formatMode !== (detail.key.formatMode ?? 'plain')) return true
    return targetLocales.some(
      (loc) => (translations[loc]?.value ?? '') !== (detail.key.translations[loc]?.value ?? ''),
    )
  }, [
    isNew,
    keyPath,
    enUsValue,
    detail,
    translatorNotes,
    maxLength,
    formatMode,
    targetLocales,
    translations,
  ])

  // Live Rule QA map per locale (120ms debounced)
  const qaByLocale = useMemo(() => {
    const map: Record<string, QaViolation[]> = {}
    for (const loc of targetLocales) {
      const targetText = debouncedTranslations[loc]?.value ?? ''
      map[loc] = runDeterministicRuleQa({
        sourceText: debouncedEnUs,
        targetText,
        maxLength,
        forbiddenTerms,
      })
    }
    return map
  }, [targetLocales, debouncedTranslations, debouncedEnUs, maxLength, forbiddenTerms])

  const blockingErrorCount = useMemo(
    () =>
      Object.values(qaByLocale).filter((list) => list.some((v) => v.severity === 'error')).length,
    [qaByLocale],
  )

  const flaggedCount = useMemo(
    () =>
      targetLocales.filter((loc) => {
        const list = qaByLocale[loc] ?? []
        const st = translations[loc]?.status
        return list.length > 0 || st === 'qa_error' || st === 'needs_review' || st === 'outdated'
      }).length,
    [targetLocales, qaByLocale, translations],
  )

  const missingLocales = useMemo(
    () =>
      targetLocales.filter(
        (loc) => !(translations[loc]?.value ?? '').trim() || translations[loc]?.status === 'missing',
      ),
    [targetLocales, translations],
  )

  const filteredLocales = useMemo(() => {
    if (targetFilter === 'missing') return missingLocales
    if (targetFilter === 'flagged') {
      return targetLocales.filter((loc) => {
        const list = qaByLocale[loc] ?? []
        const st = translations[loc]?.status
        return list.length > 0 || st === 'qa_error' || st === 'needs_review' || st === 'outdated'
      })
    }
    return targetLocales
  }, [targetFilter, missingLocales, targetLocales, qaByLocale, translations])

  const protectedTokens = useMemo(() => extractProtectedTokens(enUsValue), [enUsValue])

  const backHref = `/projects/${projectId}/envs/${envId}/containers/${containerId}?tab=text`

  const handleBack = () => {
    if (isDirty) {
      setUnsavedGuardOpen(true)
    } else {
      navigate(backHref)
    }
  }

  const executeSave = async (sendToLqa: boolean, hotfixReason?: string) => {
    if (sendToLqa && blockingErrorCount > 0) {
      pushToast({
        title: 'Blocking Rule QA errors remain',
        description: `Resolve ${blockingErrorCount} blocking symbol/placeholder error(s) before sending to LQA.`,
        tone: 'error',
      })
      return
    }
    if (isNew && (keyPath.trim().length < 3 || checkKeyQuery.data?.available === false)) {
      pushToast({
        title: 'Valid unique Key Identifier required',
        description: 'Enter a unique dot-notation key (at least 3 characters).',
        tone: 'error',
      })
      return
    }

    const finalEnUs = formatMode === 'richtext' ? sanitizeRichHtml(enUsValue) : enUsValue
    const payloadTranslations: Record<
      string,
      { locale: string; value: string; status: ContentStatusKind; lqaConfidence?: number }
    > = {}
    for (const loc of targetLocales) {
      const entry = translations[loc]
      if (entry && entry.value.trim().length > 0) {
        payloadTranslations[loc] = {
          locale: loc,
          value: entry.value,
          status: entry.status === 'missing' ? 'ai_draft' : entry.status,
          lqaConfidence: entry.lqaConfidence,
        }
      }
    }

    try {
      const res = await saveMutation.mutateAsync({
        projectId,
        envId,
        containerId,
        keyId: isNew ? 'new' : keyId,
        keyPath: keyPath.trim(),
        enUsValue: finalEnUs,
        translatorNotes,
        formatMode,
        maxLength,
        translations: payloadTranslations,
        sendToLqa,
        hotfixReason,
      })
      pushToast({
        title: sendToLqa ? 'Saved & sent to LQA Queue' : 'StaticText draft saved',
        description: `${res.key.keyPath} audited (${res.auditHash}).`,
        tone: 'success',
      })
      if (isNew) {
        navigate(
          `/projects/${projectId}/envs/${envId}/containers/${containerId}/static-texts/${res.key.id}`,
          { replace: true },
        )
      }
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save StaticText key.',
        tone: 'error',
      })
    }
  }

  const handleSaveClick = (sendToLqa: boolean) => {
    if (sendToLqa && blockingErrorCount > 0) {
      pushToast({
        title: 'Blocking Rule QA errors remain',
        description: `Resolve ${blockingErrorCount} blocking symbol/placeholder error(s) before sending to LQA.`,
        tone: 'error',
      })
      return
    }
    if (requiresHotfixReason) {
      setHotfixModalState({ open: true, sendToLqa })
      return
    }
    void executeSave(sendToLqa)
  }

  const changedSummary = useMemo(() => {
    const lines: string[] = []
    if (isNew) {
      lines.push(`New StaticText key: ${keyPath || '(untitled)'}`)
    } else if (detail && enUsValue !== detail.key.enUsValue) {
      lines.push('Updated en-US Mandatory Base (flags targets for re-review)')
    }
    const editedLocales = targetLocales.filter(
      (loc) =>
        (translations[loc]?.value ?? '') !== (detail?.key.translations[loc]?.value ?? ''),
    )
    if (editedLocales.length > 0) {
      lines.push(`Modified target locales: ${editedLocales.join(', ')}`)
    }
    if (lines.length === 0) {
      lines.push('Metadata / guardrail update')
    }
    return lines
  }, [isNew, keyPath, detail, enUsValue, targetLocales, translations])

  const enUsLength =
    formatMode === 'richtext'
      ? enUsValue.replace(/<[^>]+>/g, '').length
      : enUsValue.length
  const enUsOverLimit = enUsLength > maxLength
  const latestVersion = detail?.history[0]?.version ?? 6

  return (
    <div className="flex flex-col gap-5 pb-12">
      {/* Live Hotfix Banner on Active Production */}
      {isActiveProd && canHotfix && (
        <LiveHotfixBanner
          detailed
          environmentName={env.name}
          onSwitchToStage={
            stageEnv
              ? () => {
                  setActiveScope(projectId, stageEnv.id)
                  navigate(
                    `/projects/${projectId}/envs/${stageEnv.id}/containers/${containerId}/static-texts/${keyId}`,
                  )
                }
              : undefined
          }
        />
      )}

      {/* Header Actions Bar */}
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <PillButton
            variant="secondary"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />}
            onClick={handleBack}
          >
            Back to Keys
          </PillButton>
          <span className="hidden font-mono text-[13px] font-bold text-text-primary md:inline">
            {isNew ? 'New StaticText Key' : keyPath}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isNew && (
            <PillButton
              variant="secondary"
              size="sm"
              leftIcon={<History className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => setHistoryOpen(true)}
            >
              History (v{latestVersion})
            </PillButton>
          )}
          <PillButton
            variant="secondary"
            size="md"
            leftIcon={<Save className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => handleSaveClick(false)}
            disabled={saveMutation.isPending}
          >
            Save Draft
          </PillButton>
          <PillButton
            variant="primary"
            size="md"
            leftIcon={<Send className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => handleSaveClick(true)}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save & Send to LQA'}
          </PillButton>
        </div>
      </header>

      {/* Mobile Segmented Tabs (< 768px) */}
      <div
        role="tablist"
        aria-label="Editor sections"
        className="flex rounded-full border border-border-subtle bg-surface-subtle p-1 md:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'source'}
          onClick={() => setMobilePane('source')}
          className={cn(
            'min-h-[44px] flex-1 cursor-pointer rounded-full text-[13px] font-semibold transition-colors',
            mobilePane === 'source'
              ? 'bg-chip-active-bg text-chip-active-text'
              : 'text-text-secondary',
          )}
        >
          Source (en-US)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'targets'}
          onClick={() => setMobilePane('targets')}
          className={cn(
            'min-h-[44px] flex-1 cursor-pointer rounded-full text-[13px] font-semibold transition-colors',
            mobilePane === 'targets'
              ? 'bg-chip-active-bg text-chip-active-text'
              : 'text-text-secondary',
          )}
        >
          Targets ({targetLocales.length})
        </button>
      </div>

      {/* Two-Column Split Workspace (42% Left / 58% Right desktop, 20px gap) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[42%_1fr]">
        {/* LEFT COLUMN */}
        <div
          className={cn(
            'flex flex-col gap-5',
            mobilePane !== 'source' && 'hidden md:flex',
          )}
        >
          {/* Card 1: Key Attributes & Guardrails */}
          <section className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)]">
            <h2 className="text-[16px] font-semibold text-text-primary">
              Key Attributes & Guardrails
            </h2>

            {/* Key Identifier */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="editor-key-identifier"
                  className="text-[12.5px] font-semibold text-text-primary"
                >
                  Key Identifier <span className="text-primary">*</span>
                </label>
                {isNew && keyPath.trim().length >= 3 && (
                  <span
                    className={cn(
                      'text-[11.5px] font-semibold',
                      checkKeyQuery.data?.available === false
                        ? 'text-brand-soft-text'
                        : 'text-kpi-mint-text',
                    )}
                  >
                    {checkKeyQuery.isFetching
                      ? 'Checking...'
                      : checkKeyQuery.data?.available === false
                        ? 'Key already exists'
                        : '✓ Unique key verified'}
                  </span>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  id="editor-key-identifier"
                  type="text"
                  value={keyPath}
                  readOnly={!isNew}
                  onChange={(e) => setKeyPath(e.target.value)}
                  placeholder="wizard.torque.formula_hint"
                  className={cn(
                    'h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle pr-10 pl-3.5 font-mono text-[13px] font-semibold text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none',
                    !isNew && 'cursor-default opacity-90',
                  )}
                />
                <button
                  type="button"
                  aria-label="Copy Key Identifier"
                  onClick={() => {
                    void navigator.clipboard?.writeText(keyPath)
                    setCopiedKey(true)
                    window.setTimeout(() => setCopiedKey(false), 1400)
                  }}
                  className="absolute right-2 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                >
                  {copiedKey ? (
                    <Check className="h-3.5 w-3.5 text-kpi-mint-text" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {/* Translator Context & UI Notes */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="editor-translator-notes"
                className="text-[12.5px] font-semibold text-text-primary"
              >
                Translator Context & UI Notes
              </label>
              <textarea
                id="editor-translator-notes"
                rows={2}
                value={translatorNotes}
                onChange={(e) => setTranslatorNotes(e.target.value)}
                placeholder="Explain where this string appears in the UI and any domain constraints..."
                className="w-full resize-none rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>

            {/* Max Character Limit + Format Mode */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="editor-max-length"
                  className="text-[12.5px] font-semibold text-text-primary"
                >
                  Max Character Limit
                </label>
                <div className="relative flex items-center">
                  <input
                    id="editor-max-length"
                    type="number"
                    min={10}
                    max={1000}
                    value={maxLength}
                    onChange={(e) => setMaxLength(Math.max(10, Number(e.target.value) || 75))}
                    className="tabular-nums h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle pr-14 pl-3.5 font-mono text-[13px] font-semibold text-text-primary focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                  <span className="pointer-events-none absolute right-3 text-[12px] text-text-muted">
                    chars
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-primary">Format Mode</span>
                <div
                  role="group"
                  aria-label="Format Mode"
                  className="flex h-10 items-center rounded-full border border-border-subtle bg-surface-subtle p-1"
                >
                  <button
                    type="button"
                    aria-pressed={formatMode === 'plain'}
                    onClick={() => setFormatMode('plain')}
                    className={cn(
                      'h-8 flex-1 cursor-pointer rounded-full px-2.5 text-[12px] font-semibold transition-colors',
                      formatMode === 'plain'
                        ? 'bg-chip-active-bg text-chip-active-text'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    Plain Text
                  </button>
                  <button
                    type="button"
                    aria-pressed={formatMode === 'richtext'}
                    onClick={() => setFormatMode('richtext')}
                    className={cn(
                      'h-8 flex-1 cursor-pointer rounded-full px-2.5 text-[12px] font-semibold transition-colors',
                      formatMode === 'richtext'
                        ? 'bg-chip-active-bg text-chip-active-text'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    RichText / HTML
                  </button>
                </div>
              </div>
            </div>

            {/* Protected Tokens Auto-Detected Strip */}
            <div className="flex flex-col gap-2 rounded-[14px] bg-kpi-sky-bg/60 p-3">
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-kpi-sky-text">
                <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Protected Tokens Auto-Detected</span>
              </div>
              {protectedTokens.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {protectedTokens.map((tok) => (
                    <ProtectedTokenText key={tok} text={tok} />
                  ))}
                </div>
              ) : (
                <span className="text-[12px] text-text-secondary">
                  No placeholders or math symbols detected yet.
                </span>
              )}
            </div>
          </section>

          {/* Card 2: Mandatory Source Language (en-US) */}
          <section className="flex flex-col gap-3.5 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-semibold text-text-primary">
                  Mandatory Source Language (en-US)
                </h2>
                <span className="rounded-full bg-kpi-sky-bg px-2.5 py-0.5 text-[11px] font-semibold text-kpi-sky-text">
                  Mandatory Base
                </span>
              </div>
              <span
                className={cn(
                  'tabular-nums font-mono text-[12px] font-semibold',
                  enUsOverLimit ? 'text-brand-soft-text' : 'text-text-secondary',
                )}
              >
                {enUsLength} / {maxLength} chars
              </span>
            </div>

            {formatMode === 'plain' ? (
              <textarea
                aria-label="en-US Source Text"
                rows={4}
                value={enUsValue}
                onChange={(e) => setEnUsValue(e.target.value)}
                placeholder="Enter mandatory en-US source text..."
                className="w-full resize-none rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 py-3 text-[13.5px] leading-[1.6] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            ) : (
              <RichTextTiptapEditor
                value={enUsValue}
                onChange={setEnUsValue}
                ariaLabel="en-US RichText Editor"
              />
            )}

            <p className="flex items-start gap-2 rounded-[12px] bg-surface-subtle px-3 py-2 text-[12px] text-text-secondary">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-draft" strokeWidth={1.75} />
              <span>
                Editing <span className="font-mono font-semibold">en-US</span> automatically flags
                existing target translations as <strong className="font-semibold">Outdated</strong>{' '}
                for delta re-review.
              </span>
            </p>
          </section>
        </div>

        {/* RIGHT COLUMN: Target Language Values */}
        <section
          className={cn(
            'flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)]',
            mobilePane !== 'targets' && 'hidden md:flex',
          )}
        >
          {/* Header */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16px] font-semibold text-text-primary">
                Target Language Values ({targetLocales.length})
              </h2>
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'all' as const, label: `All (${targetLocales.length})` },
                  { id: 'flagged' as const, label: `Flagged (${flaggedCount})` },
                  { id: 'missing' as const, label: `Missing (${missingLocales.length})` },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setTargetFilter(pill.id)}
                    className={cn(
                      'h-7 cursor-pointer rounded-full px-3 text-[12px] font-semibold transition-colors',
                      targetFilter === pill.id
                        ? 'bg-chip-active-bg text-chip-active-text'
                        : 'bg-surface-subtle text-text-secondary hover:bg-surface-hover hover:text-text-primary',
                    )}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <PillButton
              variant="red-outline"
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => setBatchAiOpen(true)}
            >
              AI Translate Missing
            </PillButton>
          </div>

          {/* Target Locale Cards */}
          <div className="flex flex-col gap-3">
            {filteredLocales.map((loc) => {
              const entry = translations[loc] ?? {
                locale: loc,
                value: '',
                status: 'missing' as ContentStatusKind,
              }
              const violations = qaByLocale[loc] ?? []
              const blockingErrors = violations.filter((v) => v.severity === 'error')
              const warnings = violations.filter((v) => v.severity === 'warning')
              const isMissing = !entry.value.trim()
              const hasBlockingError = blockingErrors.length > 0
              const charCount = entry.value.length
              const overBy = charCount - maxLength

              const effectiveStatus: ContentStatusKind = isMissing
                ? 'missing'
                : hasBlockingError
                  ? 'qa_error'
                  : entry.status === 'qa_error'
                    ? 'needs_review'
                    : entry.status

              return (
                <article
                  key={loc}
                  data-testid={`locale-card-${loc}`}
                  className={cn(
                    'flex flex-col gap-3 rounded-[16px] border p-4 transition-colors',
                    hasBlockingError
                      ? 'border-primary/40 bg-brand-soft/20'
                      : 'border-border-subtle bg-surface',
                  )}
                >
                  {/* Top Row: Locale + Status + Char Counter */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-surface-subtle px-2.5 py-1 font-mono text-[12px] font-bold text-text-primary">
                        {loc}
                      </span>
                      <StatusPill
                        status={effectiveStatus === 'missing' ? 'fallback' : effectiveStatus}
                        label={
                          isMissing
                            ? 'Missing — en-US Fallback Active'
                            : hasBlockingError
                              ? 'Rule QA Flagged'
                              : undefined
                        }
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      {!isMissing && (
                        <span
                          className={cn(
                            'tabular-nums rounded-full px-2.5 py-0.5 font-mono text-[11.5px] font-bold',
                            overBy > 0
                              ? 'bg-brand-soft text-brand-soft-text'
                              : 'bg-kpi-mint-bg text-kpi-mint-text',
                          )}
                        >
                          {charCount}/{maxLength}
                          {overBy > 0 ? ` (+${overBy})` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Input or Missing Fallback Well */}
                  {isMissing ? (
                    <div className="flex flex-col justify-between gap-3 rounded-[14px] border border-dashed border-border-strong bg-surface-subtle/60 p-3.5 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                          en-US Fallback Preview
                        </p>
                        <p className="mt-0.5 text-[13px] text-text-secondary/80">
                          {enUsValue || 'No en-US source text yet.'}
                        </p>
                      </div>
                      <PillButton
                        variant="secondary"
                        size="sm"
                        leftIcon={<Sparkles className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />}
                        onClick={() =>
                          setTranslations((prev) => ({
                            ...prev,
                            [loc]: {
                              locale: loc,
                              value: enUsValue,
                              status: 'ai_draft',
                              lqaConfidence: 94,
                            },
                          }))
                        }
                        className="shrink-0"
                      >
                        Generate AI Draft
                      </PillButton>
                    </div>
                  ) : (
                    <textarea
                      aria-label={`${loc} translation`}
                      rows={2}
                      value={entry.value}
                      onChange={(e) =>
                        setTranslations((prev) => ({
                          ...prev,
                          [loc]: {
                            ...(prev[loc] ?? { locale: loc, status: 'needs_review' }),
                            value: e.target.value,
                          },
                        }))
                      }
                      className="w-full resize-none rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px] leading-[1.55] text-text-primary focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                  )}

                  {/* Live Rule QA Feedback */}
                  <AnimatePresence>
                    {!isMissing && (hasBlockingError || warnings.length > 0) && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className={cn(
                          'flex flex-col gap-2 rounded-[14px] p-3 text-[12px]',
                          hasBlockingError
                            ? 'border border-primary/25 bg-brand-soft text-brand-soft-text'
                            : 'border border-status-draft/30 bg-kpi-cream-bg text-kpi-cream-text',
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-semibold">
                            {hasBlockingError ? (
                              <ShieldAlert className="h-4 w-4 text-primary" strokeWidth={1.75} />
                            ) : (
                              <AlertTriangle className="h-4 w-4" strokeWidth={1.75} />
                            )}
                            <span>
                              {hasBlockingError
                                ? `Rule QA Blocked (${blockingErrors.length} error${blockingErrors.length === 1 ? '' : 's'})`
                                : 'Warning: MaxLengthExceeded (Reviewer override allowed)'}
                            </span>
                          </div>

                          {hasBlockingError && (
                            <PillButton
                              variant="primary"
                              size="sm"
                              leftIcon={<Wand2 className="h-3 w-3" strokeWidth={1.75} />}
                              onClick={() => {
                                const fixed = applySafeQaFix(enUsValue, entry.value)
                                setTranslations((prev) => ({
                                  ...prev,
                                  [loc]: {
                                    ...(prev[loc] ?? { locale: loc, status: 'needs_review' }),
                                    value: fixed,
                                    status: 'needs_review',
                                  },
                                }))
                              }}
                            >
                              Apply Safe Fix
                            </PillButton>
                          )}
                        </div>

                        <ul className="flex flex-col gap-1 pl-5 list-disc">
                          {violations.map((v, i) => (
                            <li key={`${v.code}-${i}`}>
                              <span className="font-mono font-semibold">
                                [{v.severity.toUpperCase()}]
                              </span>{' '}
                              {v.message}
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Healthy QA Chips + Actions */}
                  {!isMissing && !hasBlockingError && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-kpi-mint-text">
                        <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-0.5">
                          <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                          Symbols Intact
                        </span>
                        {protectedTokens.some((t) => t.startsWith('{')) && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-0.5">
                            ✓ Placeholders Valid
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-0.5">
                          ✓ Glossary Matched
                        </span>
                        {entry.lqaConfidence && (
                          <span className="tabular-nums rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-text-secondary">
                            AI Score {entry.lqaConfidence}%
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <PillButton
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setTranslations((prev) => ({
                              ...prev,
                              [loc]: {
                                ...(prev[loc] ?? { locale: loc }),
                                value: enUsValue,
                                status: 'ai_draft',
                                lqaConfidence: 95,
                              },
                            }))
                          }
                        >
                          Re-translate
                        </PillButton>
                        {!isNew && (
                          <PillButton
                            variant="secondary"
                            size="sm"
                            onClick={() => setHistoryOpen(true)}
                          >
                            History
                          </PillButton>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </section>
      </div>

      {/* Drawers & Modals */}
      <VersionHistoryDrawer
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        keyPath={keyPath}
        versions={detail?.history ?? []}
        onRestoreToDraft={(ver) => {
          setEnUsValue(ver.enUsValue)
          pushToast({
            title: `Restored v${ver.version} to draft`,
            description: 'Review and save to publish this restored en-US source.',
            tone: 'info',
          })
        }}
      />

      <LiveHotfixConfirmationModal
        open={hotfixModalState.open}
        onOpenChange={(open) => setHotfixModalState((prev) => ({ ...prev, open }))}
        environmentName={env.name}
        keyPath={keyPath}
        changedSummary={changedSummary}
        isSendingToLqa={hotfixModalState.sendToLqa}
        isSubmitting={saveMutation.isPending}
        onConfirm={(reason) => void executeSave(hotfixModalState.sendToLqa, reason)}
      />

      <BatchAiConfiguratorModal
        open={batchAiOpen}
        onOpenChange={setBatchAiOpen}
        projectId={projectId}
        envId={envId}
        containerId={containerId}
        containerSlug={containerId}
        targetLocales={missingLocales.length > 0 ? missingLocales : targetLocales}
        selectedKeyIds={isNew ? [] : [keyId]}
        totalKeysCount={1}
        requiresHotfixReason={requiresHotfixReason}
        environmentName={env.name}
        onJobStarted={(jobId) => setActiveJobId(jobId)}
      />

      {/* Unsaved Changes Guard Modal */}
      <RoundedModal
        open={unsavedGuardOpen}
        onOpenChange={setUnsavedGuardOpen}
        title="Discard Unsaved Changes?"
        subtitle="You have unsaved edits in the StaticText Split Editor."
        icon={<AlertTriangle className="h-5 w-5" strokeWidth={1.75} />}
        footer={
          <div className="flex w-full items-center justify-end gap-2.5">
            <PillButton variant="secondary" size="md" onClick={() => setUnsavedGuardOpen(false)}>
              Keep Editing
            </PillButton>
            <PillButton
              variant="primary"
              size="md"
              onClick={() => {
                setUnsavedGuardOpen(false)
                navigate(backHref)
              }}
            >
              Discard & Leave
            </PillButton>
          </div>
        }
      >
        <p className="text-[13px] text-text-secondary">
          Leaving now will discard your unpersisted changes to{' '}
          <span className="font-mono font-semibold text-text-primary">
            {keyPath || 'this StaticText key'}
          </span>
          .
        </p>
      </RoundedModal>
    </div>
  )
}

export function StaticTextEditorPage({ forceNew = false }: { forceNew?: boolean }) {
  const {
    projectId: paramProjectId,
    envId: paramEnvId,
    containerId: paramContainerId,
    keyId: paramKeyId,
  } = useParams<{
    projectId?: string
    envId?: string
    containerId?: string
    keyId?: string
  }>()
  const [searchParams] = useSearchParams()

  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const activeEnvironmentId = useUiShellStore((s) => s.activeEnvironmentId)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const { hasEnvironmentAccess } = usePermissions()
  const navigate = useNavigate()

  const projectId = paramProjectId ?? activeProjectId
  const envId = paramEnvId ?? activeEnvironmentId
  const containerId = paramContainerId ?? 'ctr-drive-sizing'
  const isNew =
    forceNew || paramKeyId === 'new' || searchParams.get('mode') === 'new'
  const keyId = isNew ? 'new' : (paramKeyId ?? searchParams.get('key') ?? 'key-torque-formula')

  useEffect(() => {
    if (
      paramProjectId &&
      paramEnvId &&
      hasEnvironmentAccess(paramProjectId, paramEnvId) &&
      (paramProjectId !== activeProjectId || paramEnvId !== activeEnvironmentId)
    ) {
      setActiveScope(paramProjectId, paramEnvId)
    }
  }, [
    paramProjectId,
    paramEnvId,
    activeProjectId,
    activeEnvironmentId,
    hasEnvironmentAccess,
    setActiveScope,
  ])

  const detailQuery = useStaticTextDetail(projectId, envId, containerId, keyId)

  return (
    <RequireScope
      projectId={projectId}
      environmentId={envId}
      fallback={
        <div className="rounded-[20px] border border-border-subtle bg-surface p-8 text-center">
          <Lock className="mx-auto mb-3 h-7 w-7 text-text-muted" strokeWidth={1.75} />
          <h2 className="text-[18px] font-semibold text-text-primary">
            Environment Outside Your RBAC Scope
          </h2>
          <div className="mt-4">
            <PillButton variant="primary" size="md" onClick={() => navigate('/')}>
              Back to Dashboard
            </PillButton>
          </div>
        </div>
      }
    >
      {!isNew && detailQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[42%_1fr]" aria-busy="true">
          <div className="flex flex-col gap-5">
            <SkeletonShimmer className="h-72 w-full rounded-[20px]" />
            <SkeletonShimmer className="h-56 w-full rounded-[20px]" />
          </div>
          <SkeletonShimmer className="h-[540px] w-full rounded-[20px]" />
        </div>
      ) : (
        <StaticTextEditorInner
          key={`${projectId}-${envId}-${containerId}-${keyId}-${detailQuery.data?.key.id ?? 'new'}`}
          projectId={projectId}
          envId={envId}
          containerId={containerId}
          keyId={keyId}
          detail={detailQuery.data ?? null}
          isNew={isNew}
        />
      )}
    </RequireScope>
  )
}
