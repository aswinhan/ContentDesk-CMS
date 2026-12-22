import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Archive,
  Check,
  CloudDownload,
  Copy,
  FileCode2,
  FileSpreadsheet,
  Globe2,
  KeyRound,
  Layers,
  Loader2,
  Play,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { RequirePermission, usePermissions } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { EmptyStateCard } from '@/design-system/primitives/EmptyStateCard'
import { PastelKpiCard } from '@/design-system/primitives/PastelKpiCard'
import { PillButton } from '@/design-system/primitives/PillButton'
import { cn } from '@/design-system/utils/cn'
import { useEnvContainers } from '@/features/containers/containersApi'
import {
  downloadCompleteContainerPackage,
  downloadExcelRoundtrip,
  downloadSvgBundle,
  downloadWebJsonBundle,
  useTestDeliveryEndpoint,
  type DeliveryTestResult,
} from '@/features/delivery/deliveryApi'
import { useScopedProjects } from '@/features/projects/projectsApi'
import { mockEnvironments, mockTargetLocales12 } from '@/mocks/db'

type ExportTileId = 'json' | 'xlsx' | 'svg' | 'complete'

function DeliveryContent() {
  const navigate = useNavigate()
  const { hasProjectAccess } = usePermissions()
  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const activeEnvironmentId = useUiShellStore((s) => s.activeEnvironmentId)
  const pushToast = useUiShellStore((s) => s.pushToast)

  const projectsQuery = useScopedProjects()
  const scopedProjects = useMemo(
    () => (projectsQuery.data ?? []).filter((p) => hasProjectAccess(p.id)),
    [projectsQuery.data, hasProjectAccess],
  )
  const activeProject = useMemo(
    () => scopedProjects.find((p) => p.id === activeProjectId) ?? scopedProjects[0] ?? null,
    [scopedProjects, activeProjectId],
  )
  const projectId = activeProject?.id ?? 'proj-zelda'
  const projectSlug = activeProject?.slug ?? 'zelda'
  const activeProdLabel = activeProject?.activeProdLabel ?? 'prod-v2'
  const localeCount = activeProject?.localeCount ?? 12

  const effectiveEnvId = useMemo(() => {
    const projectEnvs = mockEnvironments.filter((e) => e.projectId === projectId)
    if (projectEnvs.some((e) => e.id === activeEnvironmentId)) {
      return activeEnvironmentId
    }
    return (
      projectEnvs.find((e) => e.isActiveProduction)?.id ??
      projectEnvs[0]?.id ??
      'env-zelda-stage'
    )
  }, [projectId, activeEnvironmentId])

  const containersQuery = useEnvContainers(projectId, effectiveEnvId)
  const containers = useMemo(() => containersQuery.data ?? [], [containersQuery.data])

  // Left card: Live Alias REST Delivery API state
  const [apiContainerId, setApiContainerId] = useState('')
  const effectiveApiContainer = useMemo(
    () =>
      containers.find((c) => c.id === apiContainerId) ??
      containers[0] ?? { id: 'ctr-drive-sizing', slug: 'drive-sizing-wizard' },
    [containers, apiContainerId],
  )
  const [apiLocale, setApiLocale] = useState('ja-JP')
  const [apiInclude, setApiInclude] = useState<'all' | 'statictext' | 'svgs'>('all')
  const [apiFormat, setApiFormat] = useState<'detailed' | 'flat'>('detailed')
  const [simulate304, setSimulate304] = useState(false)
  const [testResult, setTestResult] = useState<DeliveryTestResult | null>(null)

  const [copiedUrl, setCopiedUrl] = useState(false)
  const [copiedJson, setCopiedJson] = useState(false)
  const [copiedCurl, setCopiedCurl] = useState(false)

  // Right card: Offline Developer & Roundtrip Downloads state
  const [exportContainerId, setExportContainerId] = useState('')
  const effectiveExportContainer = useMemo(
    () =>
      containers.find((c) => c.id === exportContainerId) ??
      containers[0] ?? { id: 'ctr-drive-sizing', slug: 'drive-sizing-wizard' },
    [containers, exportContainerId],
  )
  const [applyFallback, setApplyFallback] = useState(true)
  const [includeFallbackInExcel, setIncludeFallbackInExcel] = useState(false)
  const [includeAiDrafts, setIncludeAiDrafts] = useState(false)
  const [downloadingTile, setDownloadingTile] = useState<ExportTileId | null>(null)

  const testMutation = useTestDeliveryEndpoint()

  const endpointPath = useMemo(() => {
    const qs = new URLSearchParams({
      locale: apiLocale,
      format: apiFormat,
    })
    if (apiInclude !== 'all') {
      qs.set('include', apiInclude)
    }
    return `/api/v1/delivery/projects/${projectSlug}/env/production/containers/${effectiveApiContainer.slug}?${qs.toString()}`
  }, [projectSlug, effectiveApiContainer.slug, apiLocale, apiFormat, apiInclude])

  const curlCommand = useMemo(() => {
    const etagHeader = simulate304
      ? ` \\\n  -H 'If-None-Match: "W/${projectSlug}-${activeProdLabel}-1964"'`
      : ''
    return `curl -sS "https://contentdesk.in.abb.com${endpointPath}" \\\n  -H "Authorization: Bearer $CONTENTDESK_API_KEY"${etagHeader}`
  }, [endpointPath, simulate304, projectSlug, activeProdLabel])

  const { mutateAsync: testDeliveryMutateAsync } = testMutation

  const runLiveTest = useCallback(
    async (overrides?: Partial<{ format: 'detailed' | 'flat'; etag304: boolean }>) => {
      const res = await testDeliveryMutateAsync({
        projectSlug,
        containerSlug: effectiveApiContainer.slug,
        locale: apiLocale,
        include: apiInclude,
        format: overrides?.format ?? apiFormat,
        simulateEtag304: overrides?.etag304 ?? simulate304,
      })
      setTestResult(res)
    },
    [
      testDeliveryMutateAsync,
      projectSlug,
      effectiveApiContainer.slug,
      apiLocale,
      apiInclude,
      apiFormat,
      simulate304,
    ],
  )

  useEffect(() => {
    const id = window.setTimeout(() => {
      void runLiveTest()
    }, 0)
    return () => window.clearTimeout(id)
  }, [runLiveTest])

  const handleCopy = async (text: string, which: 'url' | 'json' | 'curl', label: string) => {
    try {
      await navigator.clipboard?.writeText(text)
    } catch {
      // Clipboard API may be unavailable in test environments
    }
    if (which === 'url') {
      setCopiedUrl(true)
      window.setTimeout(() => setCopiedUrl(false), 1800)
    } else if (which === 'json') {
      setCopiedJson(true)
      window.setTimeout(() => setCopiedJson(false), 1800)
    } else {
      setCopiedCurl(true)
      window.setTimeout(() => setCopiedCurl(false), 1800)
    }
    pushToast({
      title: `${label} copied`,
      description: 'Copied to clipboard.',
      tone: 'success',
    })
  }

  const handleOfflineDownload = (tile: ExportTileId) => {
    setDownloadingTile(tile)
    window.setTimeout(() => {
      let filename: string
      if (tile === 'json') {
        filename = downloadWebJsonBundle({
          projectId,
          containerId: effectiveExportContainer.id,
          containerSlug: effectiveExportContainer.slug,
          locale: apiLocale,
          applyFallback,
          includeAiDrafts,
        })
      } else if (tile === 'xlsx') {
        filename = downloadExcelRoundtrip({
          projectId,
          containerId: effectiveExportContainer.id,
          containerSlug: effectiveExportContainer.slug,
          includeFallbackInExcel,
          includeAiDrafts,
        })
      } else if (tile === 'svg') {
        filename = downloadSvgBundle({
          projectId,
          containerId: effectiveExportContainer.id,
          containerSlug: effectiveExportContainer.slug,
        })
      } else {
        filename = downloadCompleteContainerPackage({
          projectId,
          containerId: effectiveExportContainer.id,
          containerSlug: effectiveExportContainer.slug,
          locale: apiLocale,
          applyFallback,
          includeFallbackInExcel,
          includeAiDrafts,
        })
      }

      setDownloadingTile(null)
      pushToast({
        title: 'Export Package Ready',
        description: `Downloaded ${filename}`,
        tone: 'success',
      })
    }, 180)
  }

  const formattedJson = useMemo(() => {
    if (!testResult) return '// Loading live payload...'
    if (testResult.status === 304) {
      return JSON.stringify(
        {
          status: 304,
          message: 'Not Modified — Client ETag matches Active Production payload',
          etag: testResult.etag,
        },
        null,
        2,
      )
    }
    return JSON.stringify(testResult.payload, null, 2)
  }, [testResult])

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-text-primary">
              Delivery &amp; File Exports
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-kpi-mint-bg px-3 py-1 text-[12px] font-semibold text-kpi-mint-text shadow-[var(--shadow-resting)]">
              <span
                className="h-2 w-2 animate-pulse rounded-full bg-status-published"
                aria-hidden="true"
              />
              ● Alias Active: production → {activeProdLabel}
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-text-secondary">
            Zero-downtime REST delivery endpoint with automatic en-US fallback and v1 offline
            developer bundles.
          </p>
        </div>

        <PillButton
          variant="secondary"
          size="md"
          onClick={() => navigate('/api-webhooks')}
          leftIcon={<KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          Manage API Keys
        </PillButton>
      </div>

      {/* 4-Column Pastel KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PastelKpiCard
          slot="mint"
          label="Active Production Alias"
          value={activeProdLabel}
          subtitle="Zero-downtime pointer"
          icon={<Layers className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        />
        <PastelKpiCard
          slot="sky"
          label="Published Payload Scope"
          value="1,964"
          subtitle="StaticText keys & SVGs"
          icon={<FileCode2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        />
        <PastelKpiCard
          slot="cream"
          label="Configured Locales"
          value={localeCount}
          subtitle="en-US mandatory source"
          icon={<Globe2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        />
        <PastelKpiCard
          slot="peach"
          label="Auto Fallback Coverage"
          value="100%"
          subtitle="Zero broken keys in prod"
          icon={<ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        />
      </div>

      {/* Two-Column Main Workspace (7/5 split desktop, strictly bounded) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT CARD — 1. Live REST Delivery API Tester */}
        <section
          aria-labelledby="delivery-rest-heading"
          className="flex min-w-0 flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)] xl:col-span-7"
        >
          <div>
            <h2
              id="delivery-rest-heading"
              className="text-[16px] font-bold tracking-[-0.01em] text-text-primary"
            >
              1. Live REST Delivery API Tester
            </h2>
            <p className="mt-0.5 text-[13px] text-text-secondary">
              Fetch live localized JSON directly from your app with automatic{' '}
              <code className="font-mono text-[12px]">en-US</code> fallback.
            </p>
          </div>

          {/* Endpoint URL Well (14px subtle, JetBrains Mono) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-border-subtle bg-surface-subtle px-3.5 py-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-x-auto">
              <span className="shrink-0 rounded-full bg-kpi-mint-bg px-2.5 py-0.5 font-mono text-[11px] font-bold text-kpi-mint-text">
                GET
              </span>
              <code
                data-testid="delivery-endpoint-url"
                className="whitespace-nowrap font-mono text-[12px] text-text-primary"
              >
                {endpointPath}
              </code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(endpointPath, 'url', 'Endpoint URL')}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-text-secondary shadow-[var(--shadow-resting)] transition-colors hover:text-text-primary"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-kpi-mint-text" strokeWidth={2} />
                  Copied ✓
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Copy
                </>
              )}
            </button>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-text-secondary">Container</span>
              <select
                aria-label="API Test Container"
                value={effectiveApiContainer.id}
                onChange={(e) => setApiContainerId(e.target.value)}
                className="h-9 rounded-[12px] border border-border-subtle bg-surface-subtle px-2.5 text-[12.5px] font-medium text-text-primary focus:border-primary focus:outline-none"
              >
                {containers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.slug}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-text-secondary">Locale</span>
              <select
                aria-label="API Test Locale"
                value={apiLocale}
                onChange={(e) => setApiLocale(e.target.value)}
                className="h-9 rounded-[12px] border border-border-subtle bg-surface-subtle px-2.5 font-mono text-[12.5px] font-medium text-text-primary focus:border-primary focus:outline-none"
              >
                <option value="ja-JP">ja-JP (Fallback Demo)</option>
                <option value="en-US">en-US (Base)</option>
                {mockTargetLocales12
                  .filter((l) => l !== 'ja-JP')
                  .map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-text-secondary">Include</span>
              <select
                aria-label="API Test Include"
                value={apiInclude}
                onChange={(e) =>
                  setApiInclude(e.target.value as 'all' | 'statictext' | 'svgs')
                }
                className="h-9 rounded-[12px] border border-border-subtle bg-surface-subtle px-2.5 text-[12.5px] font-medium text-text-primary focus:border-primary focus:outline-none"
              >
                <option value="all">StaticText + SVGs</option>
                <option value="statictext">StaticText</option>
                <option value="svgs">SVGs</option>
              </select>
            </label>
          </div>

          {/* Format Segmented Toggle + ETag 304 Toggle + Test CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Payload format"
                className="inline-flex rounded-full border border-border-subtle bg-surface-subtle p-1"
              >
                {(['detailed', 'flat'] as const).map((fmt) => {
                  const active = apiFormat === fmt
                  return (
                    <button
                      key={fmt}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setApiFormat(fmt)
                        void runLiveTest({ format: fmt })
                      }}
                      className={cn(
                        'cursor-pointer rounded-full px-3 py-1 font-mono text-[12px] font-semibold transition-colors',
                        active
                          ? 'bg-chip-active-bg text-chip-active-text shadow-[var(--shadow-resting)]'
                          : 'text-text-secondary hover:text-text-primary',
                      )}
                    >
                      {fmt}
                    </button>
                  )
                })}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface-subtle px-3 py-1.5 text-[12px] font-medium text-text-secondary hover:bg-surface-hover">
                <input
                  type="checkbox"
                  checked={simulate304}
                  onChange={(e) => {
                    const next = e.target.checked
                    setSimulate304(next)
                    void runLiveTest({ etag304: next })
                  }}
                  className="h-3.5 w-3.5 accent-primary"
                />
                <span>Simulate ETag 304 Cache Hit</span>
              </label>
            </div>

            <PillButton
              variant="primary"
              size="sm"
              loading={testMutation.isPending}
              onClick={() => void runLiveTest()}
              leftIcon={<Play className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />}
            >
              ▶ Test Request
            </PillButton>
          </div>

          {/* Live Response Panel (16px matte graphite surface) */}
          <div className="overflow-hidden rounded-[16px] border border-border-subtle bg-code-surface text-code-text shadow-[var(--shadow-resting)]">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-code-surface-bar px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span
                  data-testid="delivery-status-badge"
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11.5px] font-semibold tabular-nums',
                    testResult?.status === 304
                      ? 'bg-kpi-sky-bg text-kpi-sky-text'
                      : 'bg-kpi-mint-bg text-kpi-mint-text',
                  )}
                >
                  {testResult?.status === 304
                    ? `304 Not Modified • ${testResult.durationMs}ms • ETag Match`
                    : `200 OK • ${testResult?.durationMs ?? 38}ms${
                        testResult?.fallbackActive ? ' • Fallback Active' : ''
                      }`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy(formattedJson, 'json', 'JSON Response')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-code-surface px-2.5 py-1 text-[11.5px] font-semibold text-code-text transition-opacity hover:opacity-85"
              >
                {copiedJson ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-status-published" strokeWidth={2} />
                    Copied ✓
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Copy JSON
                  </>
                )}
              </button>
            </div>

            <pre
              data-testid="delivery-json-output"
              className="max-h-[340px] overflow-auto p-4 font-mono text-[12.5px] leading-[1.6] text-code-text"
            >
              <code>{formattedJson}</code>
            </pre>
          </div>

          {/* Copyable cURL Bar */}
          <div className="flex items-center justify-between gap-2 rounded-[14px] border border-border-subtle bg-surface-subtle px-3.5 py-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-x-auto">
              <Terminal className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
              <code className="whitespace-nowrap font-mono text-[11.5px] text-text-secondary">
                {curlCommand.replace(/\s*\\\n\s*/g, ' ')}
              </code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(curlCommand, 'curl', 'cURL Command')}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-text-secondary shadow-[var(--shadow-resting)] transition-colors hover:text-text-primary"
            >
              {copiedCurl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-kpi-mint-text" strokeWidth={2} />
                  Copied ✓
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Copy cURL
                </>
              )}
            </button>
          </div>
        </section>

        {/* RIGHT CARD — 2. Offline File Exports */}
        <section
          aria-labelledby="delivery-offline-heading"
          className="flex min-w-0 flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)] xl:col-span-5"
        >
          <div className="flex flex-col gap-4">
            <div>
              <h2
                id="delivery-offline-heading"
                className="text-[16px] font-bold tracking-[-0.01em] text-text-primary"
              >
                2. Offline File Exports
              </h2>
              <p className="mt-0.5 text-[13px] text-text-secondary">
                Download static localization bundles for build-time bundling or offline review.
              </p>
            </div>

            {/* Container Selector */}
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-text-secondary">
                Target Container
              </span>
              <select
                aria-label="Export Target Container"
                value={effectiveExportContainer.id}
                onChange={(e) => setExportContainerId(e.target.value)}
                className="h-10 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13px] font-medium text-text-primary focus:border-primary focus:outline-none"
              >
                {containers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.slug} ({c.staticTextCount} keys • {c.svgCount} SVGs)
                  </option>
                ))}
              </select>
            </label>

            {/* 3 Domain Checkboxes */}
            <div className="flex flex-col gap-2.5 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5 text-[12.5px] text-text-primary">
                <input
                  type="checkbox"
                  checked={applyFallback}
                  onChange={(e) => setApplyFallback(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-primary"
                />
                <span>Apply automatic en-US fallback for missing keys (JSON bundle)</span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 text-[12.5px] text-text-primary">
                <input
                  type="checkbox"
                  checked={includeFallbackInExcel}
                  onChange={(e) => setIncludeFallbackInExcel(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-primary"
                />
                <span>
                  Include en-US fallback text inside .xlsx{' '}
                  <span className="text-text-secondary">
                    (unchecked by default — safe for roundtrip re-upload!)
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 text-[12.5px] text-text-primary">
                <input
                  type="checkbox"
                  checked={includeAiDrafts}
                  onChange={(e) => setIncludeAiDrafts(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-primary"
                />
                <span>Include unapproved AI Drafts (non-prod only)</span>
              </label>
            </div>

            {/* 3 Tallo-Files-style 16px Export Tile Cards */}
            <div className="flex flex-col gap-3">
              {[
                {
                  id: 'json' as const,
                  title: 'Web Application Bundle (.json)',
                  description: `UTF-8 JSON locale map (${apiLocale})`,
                  tileClass: 'bg-kpi-sky-bg text-kpi-sky-text',
                  icon: <FileCode2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />,
                },
                {
                  id: 'xlsx' as const,
                  title: 'Single-File Excel Roundtrip (.xlsx)',
                  description: includeFallbackInExcel
                    ? 'Includes en-US fallback text in blank targets'
                    : 'Matches Sample Template, blanks stay empty by default',
                  tileClass: 'bg-kpi-mint-bg text-kpi-mint-text',
                  icon: (
                    <FileSpreadsheet className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  ),
                },
                {
                  id: 'svg' as const,
                  title: 'Localized SVG Asset Pack (.zip)',
                  description: 'Strict .svg assets + SHA-256 manifest.json metadata',
                  tileClass: 'bg-kpi-peach-bg text-kpi-peach-text',
                  icon: <Archive className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />,
                },
              ].map((tile) => {
                const isLoading = downloadingTile === tile.id
                return (
                  <motion.button
                    key={tile.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                    onClick={() => handleOfflineDownload(tile.id)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-[16px] border border-border-subtle bg-surface p-4 text-left shadow-[var(--shadow-resting)] transition-shadow hover:shadow-[var(--shadow-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] transition-transform duration-180 group-hover:scale-[1.06]',
                          tile.tileClass,
                        )}
                      >
                        {tile.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-text-primary">{tile.title}</p>
                        <p className="mt-0.5 truncate text-[12px] text-text-secondary">
                          {tile.description}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-text-secondary transition-colors group-hover:bg-primary group-hover:text-on-primary">
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                      ) : (
                        <CloudDownload className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </span>
                  </motion.button>
                )
              })}
            </div>
          </div>

          <PillButton
            variant="secondary"
            size="md"
            loading={downloadingTile === 'complete'}
            onClick={() => handleOfflineDownload('complete')}
            className="w-full"
          >
            ↓ Download Complete Container Package (.zip)
          </PillButton>
        </section>
      </div>
    </div>
  )
}

export function DeliveryPage() {
  return (
    <RequirePermission
      permission="Delivery.View"
      fallback={
        <div className="mx-auto max-w-[680px] py-10">
          <EmptyStateCard
            icon={<CloudDownload className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
            title="Delivery & Exports Access Required"
            description="Your current role does not include the Delivery.View permission. Contact a ContentDesk Admin or Manager to request access."
          />
        </div>
      }
    >
      <DeliveryContent />
    </RequirePermission>
  )
}
