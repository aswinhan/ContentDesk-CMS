import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { RequirePermission } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { EmptyStateCard } from '@/design-system/primitives/EmptyStateCard'
import { PillButton } from '@/design-system/primitives/PillButton'
import { SkeletonShimmer } from '@/design-system/primitives/SkeletonShimmer'
import { SlidingTabs } from '@/design-system/primitives/SlidingTabs'
import { SpringSwitch } from '@/design-system/primitives/SpringSwitch'
import { DomainsAndHostsTabPanel } from '@/features/admin/DomainsAndHostsTabPanel'
import { LocalesTabPanel } from '@/features/admin/LocalesTabPanel'
import {
  useAddAllowedDomain,
  useMasterData,
  useSaveAiConfig,
  useTestAiConnection,
  type AiConfig,
  type AiProviderOption,
  type AiRegisterToneOption,
} from '@/features/admin/masterDataApi'

type MasterDataTab = 'ai-provider' | 'locales' | 'domains'

interface AiDraftState {
  provider: AiProviderOption
  modelDeployment: string
  endpointUrl: string
  rawApiKey: string
  temperature: string
  registerTone: AiRegisterToneOption
  strictSymbolLock: boolean
}

function toDraft(config: AiConfig): AiDraftState {
  return {
    provider: config.provider,
    modelDeployment: config.modelDeployment,
    endpointUrl: config.endpointUrl,
    rawApiKey: config.rawApiKey,
    temperature: config.temperature,
    registerTone: config.registerTone,
    strictSymbolLock: config.strictSymbolLock,
  }
}

function MasterDataContent() {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const setMasterDataDirty = useUiShellStore((s) => s.setMasterDataDirty)
  const setMasterDataSaveHandler = useUiShellStore((s) => s.setMasterDataSaveHandler)

  const [activeTab, setActiveTab] = useState<MasterDataTab>('ai-provider')
  const [draftOverride, setDraftOverride] = useState<AiDraftState | null>(null)
  const [apiKeyRevealed, setApiKeyRevealed] = useState(false)
  const [inlineDomain, setInlineDomain] = useState('')

  const dataQuery = useMasterData()
  const saveAiMutation = useSaveAiConfig()
  const testConnMutation = useTestAiConnection()
  const addDomainMutation = useAddAllowedDomain()

  const serverConfig = dataQuery.data?.aiConfig
  const draft = draftOverride ?? (serverConfig ? toDraft(serverConfig) : null)
  const setDraft = useCallback(
    (
      updater:
        | AiDraftState
        | null
        | ((prev: AiDraftState | null) => AiDraftState | null),
    ) => {
      setDraftOverride((prev) =>
        typeof updater === 'function' ? updater(prev ?? (serverConfig ? toDraft(serverConfig) : null)) : updater,
      )
    },
    [serverConfig],
  )

  const isDirty = useMemo(() => {
    if (!serverConfig || !draft) return false
    return (
      draft.provider !== serverConfig.provider ||
      draft.modelDeployment !== serverConfig.modelDeployment ||
      draft.endpointUrl !== serverConfig.endpointUrl ||
      draft.rawApiKey !== serverConfig.rawApiKey ||
      draft.temperature !== serverConfig.temperature ||
      draft.registerTone !== serverConfig.registerTone ||
      draft.strictSymbolLock !== serverConfig.strictSymbolLock
    )
  }, [serverConfig, draft])

  const handleSaveAiConfig = useCallback(async () => {
    if (!draft) return
    try {
      const saved = await saveAiMutation.mutateAsync({
        provider: draft.provider,
        modelDeployment: draft.modelDeployment.trim(),
        endpointUrl: draft.endpointUrl.trim(),
        rawApiKey: draft.rawApiKey,
        maskedApiKey:
          draft.rawApiKey.length > 8
            ? `${draft.rawApiKey.slice(0, 6)}${'•'.repeat(20)}${draft.rawApiKey.slice(-4)}`
            : '••••••••••••••••',
        temperature: draft.temperature.trim(),
        registerTone: draft.registerTone,
        strictSymbolLock: draft.strictSymbolLock,
        mandatoryLqaGate: true,
        excludeSvgFromAi: true,
      })
      setDraft(toDraft(saved))
      pushToast({
        title: 'AI Configuration saved',
        description: `${saved.provider} (${saved.modelDeployment}) is now active organization-wide.`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Failed to save AI configuration',
        description: err instanceof Error ? err.message : 'Check fields and try again.',
        tone: 'error',
      })
    }
  }, [draft, saveAiMutation, pushToast])

  // Sync dirty state & save handler with TopContextBar
  useEffect(() => {
    setMasterDataDirty(isDirty)
  }, [isDirty, setMasterDataDirty])

  useEffect(() => {
    setMasterDataSaveHandler(() => {
      void handleSaveAiConfig()
    })
    return () => {
      setMasterDataDirty(false)
      setMasterDataSaveHandler(null)
    }
  }, [handleSaveAiConfig, setMasterDataDirty, setMasterDataSaveHandler])

  const handleUndoChanges = () => {
    if (!serverConfig) return
    setDraft(toDraft(serverConfig))
    pushToast({
      title: 'Changes reverted',
      description: 'Restored last saved AI provider configuration.',
      tone: 'info',
    })
  }

  const handleTestConnection = async () => {
    if (!draft) return
    try {
      const res = await testConnMutation.mutateAsync({
        provider: draft.provider,
        endpointUrl: draft.endpointUrl,
      })
      pushToast({
        title: `${res.provider} connection healthy`,
        description: `Verified endpoint in ${res.latencyMs}ms latency.`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Connection test failed',
        description: err instanceof Error ? err.message : 'Unable to reach AI endpoint.',
        tone: 'error',
      })
    }
  }

  const handleInlineAddDomain = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = inlineDomain.trim().replace(/^@/, '').toLowerCase()
    if (!clean) return
    try {
      await addDomainMutation.mutateAsync({ domain: clean })
      pushToast({
        title: `Domain @${clean} added`,
        description: 'Corporate email self-signup allowlist updated.',
        tone: 'success',
      })
      setInlineDomain('')
    } catch (err) {
      pushToast({
        title: 'Could not add domain',
        description: err instanceof Error ? err.message : 'Enter a valid domain (e.g. abb.com).',
        tone: 'error',
      })
    }
  }

  if (dataQuery.isLoading || !dataQuery.data || !draft) {
    return (
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-10">
        <div className="flex flex-col gap-2">
          <SkeletonShimmer className="h-8 w-72 rounded-[12px]" />
          <SkeletonShimmer className="h-4 w-96 rounded-[8px]" />
        </div>
        <SkeletonShimmer className="h-10 w-full max-w-lg rounded-[12px]" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[3fr_2fr]">
          <SkeletonShimmer className="h-[580px] rounded-[20px]" />
          <div className="flex flex-col gap-5">
            <SkeletonShimmer className="h-[260px] rounded-[20px]" />
            <SkeletonShimmer className="h-[260px] rounded-[20px]" />
          </div>
        </div>
      </div>
    )
  }

  const { locales, allowedDomains, allowedWebhookHosts } = dataQuery.data
  const targetLocales = locales.filter((l) => !l.isBase)
  const previewLocales = targetLocales.slice(0, 7)
  const remainingLocalesCount = Math.max(0, targetLocales.length - previewLocales.length)

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-20"
    >
      {/* Page Header & Underlined SlidingTabs */}
      <section className="flex flex-col gap-4">
        <div className="flex max-w-3xl flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-bold tracking-tight text-text-primary">
              Master Data &amp; AI Settings
            </h1>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-[12px] font-semibold text-brand-soft-text sm:hidden">
              <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
              Admin Only
            </span>
          </div>
          <p className="text-[14px] text-text-secondary">
            Centrally govern the organization&apos;s single AI translation provider, allowed corporate email domains, and supported locales with mandatory en-US base.
          </p>
        </div>

        <SlidingTabs
          layoutId="master-data-tabs"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as MasterDataTab)}
          items={[
            { id: 'ai-provider', label: 'Central AI Provider' },
            { id: 'locales', label: 'Locales & Fallbacks', badge: locales.length },
            {
              id: 'domains',
              label: 'Allowed Domains & Webhook Hosts',
              badge: allowedDomains.length + allowedWebhookHosts.length,
            },
          ]}
        />
      </section>

      {/* Tab 1: Central AI Provider (60% Left / 40% Right) */}
      {activeTab === 'ai-provider' && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[3fr_2fr]">
          {/* Left Card: Centralized AI Translation Engine */}
          <section
            aria-labelledby="ai-engine-title"
            className="flex flex-col gap-6 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
          >
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-primary">
                  <Sparkles className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div className="flex flex-col">
                  <h2 id="ai-engine-title" className="text-[18px] font-semibold text-text-primary">
                    Single Primary AI Provider
                  </h2>
                  <span className="text-[13px] text-text-secondary">
                    Centralized AI Translation Engine
                  </span>
                </div>
              </div>

              <span
                data-testid="ai-connection-status-pill"
                className="tabular-nums inline-flex h-8 items-center gap-2 rounded-full bg-kpi-mint-bg px-3.5 text-[12.5px] font-semibold text-kpi-mint-text"
              >
                {testConnMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-status-published" />
                )}
                <span>
                  {testConnMutation.isPending
                    ? 'Testing connection…'
                    : `${serverConfig?.connectionStatus ?? 'Connected'} • ${serverConfig?.latencyMs ?? 184}ms latency`}
                </span>
              </span>
            </div>

            {/* Soft-sky Model Selection Locked Banner */}
            <div className="flex items-start gap-3 rounded-[14px] bg-kpi-sky-bg p-4 text-kpi-sky-text">
              <Info className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} />
              <div className="flex flex-col gap-0.5">
                <span className="text-[13.5px] font-semibold">Model Selection Locked</span>
                <p className="text-[12.5px] leading-relaxed">
                  All batch AI translations across Projects and Language Hub route through this single Admin-configured provider. Regular users cannot pick or swap AI models.
                </p>
              </div>
            </div>

            {/* Form Grid */}
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] font-semibold text-text-primary">
                    AI Provider
                  </span>
                  <select
                    aria-label="AI Provider"
                    value={draft.provider}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, provider: e.target.value as AiProviderOption } : prev,
                      )
                    }
                    className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary transition-colors focus:border-primary focus:bg-surface-elevated focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  >
                    <option value="Azure OpenAI Enterprise">Azure OpenAI Enterprise</option>
                    <option value="OpenAI">OpenAI</option>
                    <option value="Google Gemini">Google Gemini</option>
                    <option value="Ollama Local">Ollama Local</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] font-semibold text-text-primary">
                    Model Deployment
                  </span>
                  <input
                    type="text"
                    aria-label="Model Deployment"
                    value={draft.modelDeployment}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, modelDeployment: e.target.value } : prev,
                      )
                    }
                    className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[13px] text-text-primary transition-colors focus:border-primary focus:bg-surface-elevated focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-primary">
                  Endpoint URL
                </span>
                <input
                  type="url"
                  aria-label="Endpoint URL"
                  value={draft.endpointUrl}
                  onChange={(e) =>
                    setDraft((prev) => (prev ? { ...prev, endpointUrl: e.target.value } : prev))
                  }
                  className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[13px] text-text-primary transition-colors focus:border-primary focus:bg-surface-elevated focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-primary">
                  Encrypted API Key
                </span>
                <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-border-subtle bg-surface-subtle p-1.5 pl-3">
                  <input
                    type="text"
                    aria-label="Encrypted API Key"
                    readOnly={!apiKeyRevealed}
                    value={
                      apiKeyRevealed
                        ? draft.rawApiKey
                        : serverConfig?.maskedApiKey ?? 'sk-az-••••••••••••••••••••9c4f'
                    }
                    onChange={(e) => {
                      if (apiKeyRevealed) {
                        setDraft((prev) =>
                          prev ? { ...prev, rawApiKey: e.target.value } : prev,
                        )
                      }
                    }}
                    className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-text-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setApiKeyRevealed((v) => !v)}
                    aria-label={apiKeyRevealed ? 'Hide API key' : 'Reveal API key'}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                  >
                    {apiKeyRevealed ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                  <PillButton
                    variant="secondary"
                    size="sm"
                    loading={testConnMutation.isPending}
                    onClick={() => void handleTestConnection()}
                    data-testid="test-connection-btn"
                  >
                    Test Connection
                  </PillButton>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] font-semibold text-text-primary">
                    Default Temperature
                  </span>
                  <input
                    type="text"
                    aria-label="Default Temperature"
                    value={draft.temperature}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, temperature: e.target.value } : prev))
                    }
                    className="tabular-nums h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary transition-colors focus:border-primary focus:bg-surface-elevated focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] font-semibold text-text-primary">
                    Default Register / Tone
                  </span>
                  <select
                    aria-label="Default Register / Tone"
                    value={draft.registerTone}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev
                          ? { ...prev, registerTone: e.target.value as AiRegisterToneOption }
                          : prev,
                      )
                    }
                    className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary transition-colors focus:border-primary focus:bg-surface-elevated focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  >
                    <option value="Technical / Standard">Technical / Standard</option>
                    <option value="Industrial Safety & Compliance">
                      Industrial Safety &amp; Compliance
                    </option>
                    <option value="UI Microcopy (Concise)">UI Microcopy (Concise)</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Deterministic Safety Policies */}
            <div className="flex flex-col gap-3 border-t border-border-subtle pt-5">
              <span className="text-[11.5px] font-semibold uppercase tracking-wide text-text-secondary">
                Deterministic Safety Policies
              </span>

              {/* Policy 1: Strict Math, Greek & Formula Symbol Lock */}
              <div className="flex items-start justify-between gap-4 rounded-[14px] bg-surface-subtle p-3.5">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[13.5px] font-semibold text-text-primary">
                    Strict Math, Greek &amp; Formula Symbol Lock
                  </span>
                  <span className="text-[12.5px] text-text-secondary">
                    Never translate or spell out{' '}
                    <code className="font-mono text-[12px] text-text-primary">π, λ, Ω, Δ</code>,
                    equations, units, or{' '}
                    <code className="font-mono text-[12px] text-text-primary">
                      {'{placeholders}'}
                    </code>{' '}
                    inside StaticText.
                  </span>
                </div>
                <SpringSwitch
                  checked={draft.strictSymbolLock}
                  onCheckedChange={(checked) =>
                    setDraft((prev) => (prev ? { ...prev, strictSymbolLock: checked } : prev))
                  }
                  aria-label="Strict Math, Greek and Formula Symbol Lock"
                />
              </div>

              {/* Policy 2: Mandatory Human LQA Gate (Locked ON) */}
              <div className="flex items-start justify-between gap-4 rounded-[14px] bg-surface-subtle p-3.5">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-text-primary">
                      Mandatory Human LQA Gate
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-hover px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
                      <Lock className="h-3 w-3" strokeWidth={1.75} />
                      Locked ON
                    </span>
                  </div>
                  <span className="text-[12.5px] text-text-secondary">
                    All AI outputs land as AI Draft / Needs Review; auto-publishing is permanently disabled to guarantee human linguistic &amp; engineering sign-off.
                  </span>
                </div>
                <SpringSwitch
                  checked={true}
                  disabled={true}
                  onCheckedChange={() => {}}
                  aria-label="Mandatory Human LQA Gate"
                />
              </div>

              {/* Policy 3: Exclude Images (SVG) from AI (Locked ON) */}
              <div className="flex items-start justify-between gap-4 rounded-[14px] bg-surface-subtle p-3.5">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-text-primary">
                      Exclude Images (SVG) from AI
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-hover px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
                      <Lock className="h-3 w-3" strokeWidth={1.75} />
                      Locked ON
                    </span>
                  </div>
                  <span className="text-[12.5px] text-text-secondary">
                    Enforce manual per-locale{' '}
                    <code className="font-mono text-[12px] text-text-primary">.svg</code> upload
                    only. Zero AI generation or mutation on vector assets.
                  </span>
                </div>
                <SpringSwitch
                  checked={true}
                  disabled={true}
                  onCheckedChange={() => {}}
                  aria-label="Exclude Images (SVG) from AI"
                />
              </div>
            </div>

            {/* Card Footer */}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-5">
              <PillButton
                variant="secondary"
                size="md"
                leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
                disabled={!isDirty || saveAiMutation.isPending}
                onClick={handleUndoChanges}
              >
                Undo Changes
              </PillButton>
              <PillButton
                variant="primary"
                size="md"
                leftIcon={<Save className="h-4 w-4" strokeWidth={1.75} />}
                loading={saveAiMutation.isPending}
                disabled={!isDirty}
                onClick={() => void handleSaveAiConfig()}
              >
                Save AI Configuration
              </PillButton>
            </div>
          </section>

          {/* Right Column: 2 Stacked 20px Cards */}
          <div className="flex flex-col gap-5">
            {/* Card A: Allowed Corporate Domains */}
            <section
              aria-labelledby="domains-title"
              className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
            >
              <div className="flex flex-col gap-1">
                <h2 id="domains-title" className="text-[18px] font-semibold text-text-primary">
                  Allowed Corporate Domains
                </h2>
                <p className="text-[13px] text-text-secondary">
                  Self-sign-up and database login strictly restricted to verified company domains (Zero external SSO).
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                {allowedDomains.map((dom) => (
                  <div
                    key={dom.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2
                        className="h-[18px] w-[18px] shrink-0 text-status-published"
                        strokeWidth={1.75}
                      />
                      <span className="font-mono text-[13.5px] font-semibold text-text-primary">
                        @{dom.domain}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-0.5 text-[11.5px] font-semibold text-kpi-mint-text">
                      {dom.isDefault ? 'Default Active' : 'Active'}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={handleInlineAddDomain} className="flex items-center gap-2">
                <input
                  type="text"
                  value={inlineDomain}
                  onChange={(e) => setInlineDomain(e.target.value)}
                  placeholder="Add domain (e.g. abb.com)"
                  aria-label="Quick add corporate domain"
                  className="h-10 min-w-0 flex-1 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[13px] text-text-primary focus:border-primary focus:bg-surface-elevated focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
                <PillButton
                  type="submit"
                  variant="secondary"
                  size="md"
                  leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
                  loading={addDomainMutation.isPending}
                  disabled={!inlineDomain.trim()}
                >
                  Add
                </PillButton>
              </form>
            </section>

            {/* Card B: Configured Locales & Mandatory Fallback Preview */}
            <section
              aria-labelledby="locales-preview-title"
              className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
            >
              <div className="flex flex-col gap-1">
                <h2
                  id="locales-preview-title"
                  className="text-[18px] font-semibold text-text-primary"
                >
                  Configured Locales &amp; Mandatory Fallback Preview
                </h2>
                <p className="text-[13px] text-text-secondary">
                  <code className="font-mono text-[12px] text-text-primary">en-US</code> is
                  permanently locked as the mandatory base and universal fallback for StaticText
                  &amp; SVGs.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-chip-active-bg px-3 font-mono text-[12.5px] font-semibold text-chip-active-text">
                  en-US (Mandatory Base)
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                </span>
                {previewLocales.map((loc) => (
                  <span
                    key={loc.code}
                    className="inline-flex h-8 items-center rounded-full border border-border-subtle bg-surface-subtle px-3 font-mono text-[12.5px] font-medium text-text-primary"
                  >
                    {loc.code}
                  </span>
                ))}
                {remainingLocalesCount > 0 && (
                  <span className="tabular-nums inline-flex h-8 items-center rounded-full bg-surface-hover px-3 text-[12.5px] font-semibold text-text-secondary">
                    +{remainingLocalesCount} more
                  </span>
                )}
              </div>

              <div className="border-t border-border-subtle pt-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('locales')}
                  className="cursor-pointer text-[13px] font-semibold text-primary hover:underline"
                >
                  Manage fallback chains (e.g., fr-CA → fr-FR → en-US) →
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Tab 2: Locales & Fallbacks */}
      {activeTab === 'locales' && <LocalesTabPanel locales={locales} />}

      {/* Tab 3: Allowed Domains & Webhook Hosts */}
      {activeTab === 'domains' && (
        <DomainsAndHostsTabPanel
          allowedDomains={allowedDomains}
          allowedWebhookHosts={allowedWebhookHosts}
        />
      )}

      {/* Dirty-state Floating Save Bar Cue */}
      <AnimatePresence>
        {isDirty && (
          <motion.div
            data-testid="dirty-save-floating-bar"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-border-strong bg-surface-elevated px-4 py-2 shadow-[var(--shadow-floating)]"
          >
            <span className="h-2 w-2 rounded-full bg-primary" />
            <span className="text-[13px] font-semibold text-text-primary">
              Unsaved AI configuration changes
            </span>
            <PillButton
              variant="secondary"
              size="sm"
              onClick={handleUndoChanges}
              disabled={saveAiMutation.isPending}
            >
              Undo
            </PillButton>
            <PillButton
              variant="primary"
              size="sm"
              loading={saveAiMutation.isPending}
              onClick={() => void handleSaveAiConfig()}
            >
              Save Changes
            </PillButton>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export function MasterDataPage() {
  const navigate = useNavigate()

  return (
    <RequirePermission
      permission="Admin.Access"
      fallback={
        <div className="mx-auto max-w-[680px] py-10" data-testid="admin-access-restricted">
          <EmptyStateCard
            icon={<ShieldAlert className="h-6 w-6 text-primary" strokeWidth={1.75} />}
            title="Access Restricted"
            description="Master Data & Centralized AI Settings are restricted to platform Administrators (Admin.Access)."
            ctaLabel="Return to Dashboard"
            onCtaClick={() => navigate('/')}
          />
        </div>
      }
    >
      <MasterDataContent />
    </RequirePermission>
  )
}
