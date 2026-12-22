import { useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Webhook,
} from 'lucide-react'
import { useAuth, usePermissions } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PastelKpiCard } from '@/design-system/primitives/PastelKpiCard'
import { PillButton } from '@/design-system/primitives/PillButton'
import { RoundedModal } from '@/design-system/primitives/RoundedModal'
import { cn } from '@/design-system/utils/cn'
import {
  useApiWebhooksData,
  usePingWebhook,
  useProvisionToken,
  useRevokeToken,
  useSaveWebhook,
  type ApiTokenRecord,
} from '@/features/delivery/apiWebhooksApi'
import { useScopedProjects } from '@/features/projects/projectsApi'
import { mockEnvironments } from '@/mocks/db'

const WEBHOOK_EVENT_OPTIONS = [
  'production.alias_switched',
  'hotfix.applied',
  'import.completed',
  'lqa.approved',
  'environment.cloned',
] as const

function extractHost(urlString: string): string | null {
  try {
    const parsed = new URL(urlString.trim())
    return parsed.hostname.toLowerCase()
  } catch {
    return null
  }
}

export function ApiWebhooksPage() {
  const { user } = useAuth()
  const { hasProjectAccess, hasEnvironmentAccess } = usePermissions()
  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const pushToast = useUiShellStore((s) => s.pushToast)

  const isAdminOrManager = user?.roleName === 'Admin' || user?.roleName === 'Manager'

  const dataQuery = useApiWebhooksData()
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

  // Modals state
  const [provisionOpen, setProvisionOpen] = useState(false)
  const [tokenName, setTokenName] = useState('')
  const [tokenProjectId, setTokenProjectId] = useState(projectId)
  const [tokenTargetEnv, setTokenTargetEnv] = useState<string>('production_alias')
  const [tokenAccessMode, setTokenAccessMode] = useState<'Read-Only' | 'Read-Write'>('Read-Only')
  const [revealedToken, setRevealedToken] = useState<string | null>(null)
  const [copiedRevealed, setCopiedRevealed] = useState(false)

  const [revokeTarget, setRevokeTarget] = useState<ApiTokenRecord | null>(null)

  const tokenAccessibleEnvs = useMemo(
    () =>
      mockEnvironments.filter(
        (e) => e.projectId === tokenProjectId && hasEnvironmentAccess(tokenProjectId, e.id),
      ),
    [tokenProjectId, hasEnvironmentAccess],
  )

  const canUseProdAlias = useMemo(
    () =>
      isAdminOrManager ||
      tokenAccessibleEnvs.some((e) => e.isActiveProduction),
    [isAdminOrManager, tokenAccessibleEnvs],
  )

  const effectiveTargetEnv = useMemo(() => {
    if (tokenTargetEnv === 'production_alias' && canUseProdAlias) {
      return 'production_alias'
    }
    if (tokenAccessibleEnvs.some((e) => e.name === tokenTargetEnv)) {
      return tokenTargetEnv
    }
    if (canUseProdAlias) return 'production_alias'
    return tokenAccessibleEnvs[0]?.name ?? 'stage'
  }, [tokenTargetEnv, canUseProdAlias, tokenAccessibleEnvs])

  // Webhook form state
  const [endpointUrlOverride, setEndpointUrl] = useState<string | null>(null)
  const [enabledEventsOverride, setEnabledEventsOverride] = useState<string[] | null>(null)
  const [deliveriesOpen, setDeliveriesOpen] = useState(true)

  const endpointUrl =
    endpointUrlOverride ??
    dataQuery.data?.webhookConfig.endpointUrl ??
    'https://hooks.abb.com/contentdesk/events'
  const enabledEvents = enabledEventsOverride ??
    dataQuery.data?.webhookConfig.events ?? [
      'production.alias_switched',
      'hotfix.applied',
      'import.completed',
    ]
  const setEnabledEvents = (updater: string[] | ((prev: string[]) => string[])) => {
    setEnabledEventsOverride((prev) =>
      typeof updater === 'function' ? updater(prev ?? enabledEvents) : updater,
    )
  }

  const provisionMutation = useProvisionToken()
  const revokeMutation = useRevokeToken()
  const saveWebhookMutation = useSaveWebhook()
  const pingWebhookMutation = usePingWebhook()

  const allowedHosts = dataQuery.data?.allowedHosts ?? []
  const trimmedUrl = endpointUrl.trim()
  const isHttps = trimmedUrl.startsWith('https://')
  const parsedHost = extractHost(trimmedUrl)
  const isHostAllowed = Boolean(
    parsedHost &&
      allowedHosts.some((pattern) =>
        pattern.startsWith('*.')
          ? parsedHost.endsWith(pattern.slice(1)) && parsedHost.length > pattern.slice(1).length
          : pattern === parsedHost,
      ),
  )

  const handleProvisionSubmit = async () => {
    if (!tokenName.trim()) return
    const isProdAlias = effectiveTargetEnv === 'production_alias'
    try {
      const res = await provisionMutation.mutateAsync({
        name: tokenName.trim(),
        projectId: tokenProjectId,
        scopeType: isProdAlias ? 'production_alias' : 'explicit_env',
        envName: isProdAlias ? undefined : effectiveTargetEnv,
        accessMode: tokenAccessMode,
      })
      setRevealedToken(res.plainTextToken)
      setTokenName('')
      pushToast({
        title: 'API Token Provisioned',
        description: 'Copy the one-time token now; only its SHA-256 hash is stored.',
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Token provisioning failed',
        description: err instanceof Error ? err.message : 'Unable to create API token.',
        tone: 'error',
      })
    }
  }

  const handleCopyRevealedToken = async () => {
    if (!revealedToken) return
    try {
      await navigator.clipboard?.writeText(revealedToken)
    } catch {
      // Ignore clipboard unavailability in test environments
    }
    setCopiedRevealed(true)
    window.setTimeout(() => setCopiedRevealed(false), 1800)
    pushToast({
      title: 'Token copied to clipboard',
      description: 'Store it securely in your vault or CI secrets.',
      tone: 'success',
    })
  }

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return
    try {
      await revokeMutation.mutateAsync(revokeTarget.id)
      pushToast({
        title: 'API Token Revoked',
        description: `${revokeTarget.name} (${revokeTarget.maskedPreview}) has been invalidated.`,
        tone: 'info',
      })
      setRevokeTarget(null)
    } catch (err) {
      pushToast({
        title: 'Revoke failed',
        description: err instanceof Error ? err.message : 'Unable to revoke token.',
        tone: 'error',
      })
    }
  }

  const toggleWebhookEvent = (ev: string) => {
    setEnabledEvents((prev) =>
      prev.includes(ev) ? prev.filter((item) => item !== ev) : [...prev, ev],
    )
  }

  const handleSaveWebhook = async () => {
    if (!isHttps) {
      pushToast({
        title: 'HTTPS Required',
        description: 'Webhook endpoint URL must start with https://',
        tone: 'error',
      })
      return
    }
    try {
      await saveWebhookMutation.mutateAsync({
        endpointUrl: trimmedUrl,
        events: enabledEvents,
      })
      pushToast({
        title: 'Webhook Configuration Saved',
        description: `Subscribed to ${enabledEvents.length} events.`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save webhook.',
        tone: 'error',
      })
    }
  }

  const handleSendTestPing = async () => {
    try {
      const delivery = await pingWebhookMutation.mutateAsync(trimmedUrl)
      setDeliveriesOpen(true)
      pushToast({
        title: 'Test Ping Delivered',
        description: `${delivery.statusCode} OK • ${delivery.durationMs}ms`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Test Ping Failed',
        description: err instanceof Error ? err.message : 'Unable to reach webhook endpoint.',
        tone: 'error',
      })
    }
  }

  const summary = dataQuery.data?.summary
  const tokens = dataQuery.data?.tokens ?? []
  const deliveries = dataQuery.data?.deliveries ?? []

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.02em] text-text-primary">
            API &amp; Webhooks
          </h1>
          <p className="mt-1 text-[13.5px] text-text-secondary">
            Manage project-scoped REST delivery tokens, HMAC-SHA256 webhooks, and Active Production
            alias switches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="primary"
            size="md"
            onClick={() => {
              setRevealedToken(null)
              setProvisionOpen(true)
            }}
            leftIcon={<Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
          >
            Provision Token
          </PillButton>
        </div>
      </div>

      {/* 4-Column Pastel KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PastelKpiCard
          slot="mint"
          label="Active Scoped Tokens"
          value={summary?.activeTokensCount ?? 3}
          subtitle="SHA-256 hashed at rest"
          icon={<KeyRound className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        />
        <PastelKpiCard
          slot="sky"
          label="Monthly API Hits"
          value={(summary?.monthlyHits ?? 418240).toLocaleString()}
          subtitle="Production & Stage reads"
          icon={<Activity className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        />
        <PastelKpiCard
          slot="cream"
          label="Webhook Delivery Rate"
          value={`${summary?.deliveryRatePct ?? 99.9}%`}
          subtitle="HMAC-SHA256 signed"
          icon={<Webhook className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        />
        <PastelKpiCard
          slot="peach"
          label="Last Alias Event"
          value={summary?.lastAliasEvent ?? '2h ago'}
          subtitle="Zero-downtime cutover"
          icon={<ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        />
      </div>

      {/* Card 1 — Project & Environment Scoped API Tokens */}
      <section
        aria-labelledby="api-tokens-heading"
        className="rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="api-tokens-heading"
              className="text-[16px] font-bold tracking-[-0.01em] text-text-primary"
            >
              Project &amp; Environment Scoped API Tokens
            </h2>
            <p className="mt-0.5 text-[13px] text-text-secondary">
              Scoped read tokens let your apps safely pull translations for one project and
              environment
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle text-[11.5px] font-semibold tracking-[0.04em] uppercase text-text-muted">
                <th className="py-2.5 pr-4">Token Name</th>
                <th className="px-3 py-2.5">Scope</th>
                <th className="px-3 py-2.5">Masked Token</th>
                <th className="px-3 py-2.5">Last Used</th>
                <th className="px-3 py-2.5 text-right">Hit Count</th>
                <th className="py-2.5 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-[13px]">
              {tokens.map((tok) => (
                <tr key={tok.id} className="transition-colors hover:bg-surface-hover/50">
                  <td className="py-3 pr-4 font-semibold text-text-primary">{tok.name}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11.5px] font-semibold text-text-primary">
                        {tok.projectName}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 font-mono text-[11.5px] font-semibold',
                          tok.scopeType === 'production_alias'
                            ? 'bg-kpi-mint-bg text-kpi-mint-text'
                            : 'bg-kpi-sky-bg text-kpi-sky-text',
                        )}
                      >
                        {tok.scopeLabel}
                      </span>
                      <span className="rounded-full border border-border-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                        {tok.accessMode}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-[12.5px] text-text-secondary">
                    {tok.maskedPreview}
                  </td>
                  <td className="px-3 py-3 text-text-secondary">{tok.lastUsed}</td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-text-primary tabular-nums">
                    {tok.hitCount.toLocaleString()}
                  </td>
                  <td className="py-3 pl-4 text-right">
                    <button
                      type="button"
                      onClick={() => setRevokeTarget(tok)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-error/30 bg-brand-soft px-3 py-1 text-[11.5px] font-semibold text-brand-soft-text transition-colors hover:bg-error hover:text-on-primary"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Card 2 — HMAC-SHA256 Webhooks & Delivery Log */}
      <section
        aria-labelledby="webhooks-heading"
        className="rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="webhooks-heading"
              className="text-[16px] font-bold tracking-[-0.01em] text-text-primary"
            >
              HMAC-SHA256 Webhooks &amp; Delivery Log
            </h2>
            <p className="mt-0.5 text-[13px] text-text-secondary">
              Signed push notifications alert your apps to flush caches immediately on Production
              switches or hotfixes
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PillButton
              variant="secondary"
              size="sm"
              loading={pingWebhookMutation.isPending}
              disabled={!isHttps}
              onClick={() => void handleSendTestPing()}
              leftIcon={<Send className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />}
            >
              Send Test Ping
            </PillButton>
            <PillButton
              variant="primary"
              size="sm"
              loading={saveWebhookMutation.isPending}
              onClick={() => void handleSaveWebhook()}
            >
              Save Webhook
            </PillButton>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="webhook-endpoint-url" className="text-[12px] font-semibold text-text-secondary">
              Endpoint URL (HTTPS Required)
            </label>
            <input
              id="webhook-endpoint-url"
              type="url"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder="https://hooks.abb.com/contentdesk/events"
              className={cn(
                'h-10 rounded-[12px] border bg-surface-subtle px-3.5 font-mono text-[12.5px] text-text-primary focus:outline-none',
                !isHttps ? 'border-error' : 'border-border-subtle focus:border-primary',
              )}
            />
            {!isHttps && (
              <p role="alert" className="text-[12px] font-semibold text-error">
                Endpoint URL must use HTTPS (https://...).
              </p>
            )}
            {allowedHosts.length > 0 && isHttps && !isHostAllowed && (
              <p
                role="status"
                data-testid="webhook-allowlist-warning"
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-kpi-peach-text"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                Host &quot;{parsedHost}&quot; is outside Admin&apos;s Webhook Allowed Hostnames
                allowlist ({allowedHosts.join(', ')}).
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-text-secondary">
              Signing Secret Header Format
            </span>
            <div className="flex h-10 items-center justify-between rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 font-mono text-[12px] text-text-secondary">
              <span className="truncate">
                X-ContentDesk-Signature: t={'{ts}'},v1={'{hmac}'}
              </span>
              <span className="ml-2 shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-text-primary">
                {dataQuery.data?.webhookConfig.maskedSecret ?? 'whsec_••••7e4b'}
              </span>
            </div>
          </div>
        </div>

        {/* Event Toggle Checkbox Pills */}
        <div className="mt-4">
          <span className="text-[12px] font-semibold text-text-secondary">Subscribed Events</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {WEBHOOK_EVENT_OPTIONS.map((ev) => {
              const active = enabledEvents.includes(ev)
              return (
                <button
                  key={ev}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleWebhookEvent(ev)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[12px] font-semibold transition-colors',
                    active
                      ? 'bg-chip-active-bg text-chip-active-text'
                      : 'border border-border-subtle bg-surface-subtle text-text-secondary hover:bg-surface-hover',
                  )}
                >
                  {active && <Check className="h-3.5 w-3.5" strokeWidth={2.25} />}
                  {ev}
                </button>
              )
            })}
          </div>
        </div>

        {/* Recent Delivery Attempts Accordion */}
        <div className="mt-5 overflow-hidden rounded-[16px] border border-border-subtle bg-surface-subtle">
          <button
            type="button"
            onClick={() => setDeliveriesOpen((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-[13px] font-bold text-text-primary"
          >
            <span>Recent Delivery Attempts ({deliveries.length})</span>
            <ChevronDown
              className={cn(
                'h-4 w-4 text-text-muted transition-transform',
                deliveriesOpen ? 'rotate-180' : '',
              )}
            />
          </button>

          {deliveriesOpen && (
            <div
              data-testid="webhook-deliveries-list"
              className="divide-y divide-border-subtle border-t border-border-subtle bg-surface"
            >
              {deliveries.map((del) => (
                <div
                  key={del.id}
                  className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-kpi-mint-bg px-2.5 py-0.5 font-mono text-[11px] font-bold text-kpi-mint-text tabular-nums">
                      {del.statusCode} OK • {del.durationMs}ms
                    </span>
                    <code className="font-mono text-[12.5px] font-semibold text-text-primary">
                      {del.event}
                    </code>
                    <span className="text-[12px] text-text-muted">{del.timestamp}</span>
                  </div>
                  <code className="truncate font-mono text-[11.5px] text-text-secondary">
                    {del.signaturePreview}
                  </code>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Provision Token Modal */}
      <RoundedModal
        open={provisionOpen}
        onOpenChange={(open) => {
          setProvisionOpen(open)
          if (!open) setRevealedToken(null)
        }}
        title="Provision Scoped API Token"
        subtitle="Generate a project-scoped REST delivery key"
        icon={<KeyRound className="h-5 w-5" strokeWidth={1.75} />}
        footer={
          revealedToken ? (
            <PillButton variant="primary" onClick={() => setProvisionOpen(false)}>
              Done
            </PillButton>
          ) : (
            <>
              <PillButton variant="secondary" onClick={() => setProvisionOpen(false)}>
                Cancel
              </PillButton>
              <PillButton
                variant="primary"
                disabled={!tokenName.trim() || provisionMutation.isPending}
                loading={provisionMutation.isPending}
                onClick={() => void handleProvisionSubmit()}
              >
                Generate Token
              </PillButton>
            </>
          )
        }
      >
        {revealedToken ? (
          <div data-testid="one-time-token-reveal" className="flex flex-col gap-3">
            <div className="flex items-start gap-2.5 rounded-[14px] bg-kpi-peach-bg px-4 py-3 text-[12.5px] font-semibold text-kpi-peach-text">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Shown once — only SHA-256 hash stored. Copy and store this token now.</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[14px] border border-border-subtle bg-code-surface px-4 py-3 text-code-text">
              <code className="truncate font-mono text-[13px] font-semibold">
                {revealedToken}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyRevealedToken()}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-code-surface-bar px-3 py-1 text-[11.5px] font-semibold text-code-text hover:opacity-85"
              >
                {copiedRevealed ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-status-published" />
                    Copied ✓
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">Token Name</span>
              <input
                type="text"
                aria-label="Token Name"
                value={tokenName}
                onChange={(e) => setTokenName(e.target.value)}
                placeholder="e.g., Zelda Web Prod CDN Sync"
                className="h-10 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-text-primary focus:border-primary focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-primary">Project</span>
                <select
                  aria-label="Token Project"
                  value={tokenProjectId}
                  onChange={(e) => setTokenProjectId(e.target.value)}
                  className="h-10 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-text-primary focus:border-primary focus:outline-none"
                >
                  {scopedProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-primary">Access Mode</span>
                <select
                  aria-label="Access Mode"
                  value={tokenAccessMode}
                  onChange={(e) =>
                    setTokenAccessMode(e.target.value as 'Read-Only' | 'Read-Write')
                  }
                  className="h-10 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-text-primary focus:border-primary focus:outline-none"
                >
                  <option value="Read-Only">Read-Only</option>
                  <option value="Read-Write">Read-Write</option>
                </select>
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="provision-target-env"
                className="text-[12.5px] font-semibold text-text-primary"
              >
                Target Environment
              </label>
              <select
                id="provision-target-env"
                aria-label="Target Environment"
                value={effectiveTargetEnv}
                onChange={(e) => setTokenTargetEnv(e.target.value)}
                className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-text-primary focus:border-primary focus:outline-none"
              >
                {canUseProdAlias && (
                  <option value="production_alias">
                    Production Alias (Auto-follows Live Prod)
                  </option>
                )}
                {tokenAccessibleEnvs.map((env) => (
                  <option key={env.id} value={env.name}>
                    {env.name}
                    {env.isActiveProduction ? ' (Current Active Prod)' : ''}
                  </option>
                ))}
              </select>
              <p className="text-[11.5px] text-text-muted">
                Production Alias automatically follows live Production switches without rotating
                API keys.
              </p>
            </div>
          </div>
        )}
      </RoundedModal>

      {/* Revoke Token Confirmation Modal */}
      <RoundedModal
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null)
        }}
        title="Revoke API Token"
        subtitle="Immediate invalidation across all delivery endpoints"
        icon={<Trash2 className="h-5 w-5" strokeWidth={1.75} />}
        footer={
          <>
            <PillButton variant="secondary" onClick={() => setRevokeTarget(null)}>
              Cancel
            </PillButton>
            <PillButton
              variant="destructive"
              loading={revokeMutation.isPending}
              onClick={() => void handleConfirmRevoke()}
            >
              Confirm Revoke
            </PillButton>
          </>
        }
      >
        <p className="text-[13.5px] text-text-secondary">
          Are you sure you want to revoke{' '}
          <strong className="text-text-primary">{revokeTarget?.name}</strong> (
          <code className="font-mono text-[12.5px]">{revokeTarget?.maskedPreview}</code>)? Any
          services using this token will immediately receive 401 Unauthorized.
        </p>
      </RoundedModal>
    </div>
  )
}
