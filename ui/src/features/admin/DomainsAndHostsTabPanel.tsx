import { useState } from 'react'
import { Building2, CheckCircle2, Lock, Plus, ShieldCheck, Trash2, Webhook } from 'lucide-react'
import { Link } from 'react-router'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton } from '@/design-system/primitives/PillButton'
import {
  useAddAllowedDomain,
  useAddWebhookHost,
  useRemoveAllowedDomain,
  useRemoveWebhookHost,
  type AllowedDomain,
} from '@/features/admin/masterDataApi'

interface DomainsAndHostsTabPanelProps {
  allowedDomains: AllowedDomain[]
  allowedWebhookHosts: string[]
}

export function DomainsAndHostsTabPanel({
  allowedDomains,
  allowedWebhookHosts,
}: DomainsAndHostsTabPanelProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const addDomainMutation = useAddAllowedDomain()
  const removeDomainMutation = useRemoveAllowedDomain()
  const addHostMutation = useAddWebhookHost()
  const removeHostMutation = useRemoveWebhookHost()

  const [newDomain, setNewDomain] = useState('')
  const [newDomainDesc, setNewDomainDesc] = useState('')
  const [newHost, setNewHost] = useState('')

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newDomain.trim().replace(/^@/, '').toLowerCase()
    if (!clean) return
    try {
      await addDomainMutation.mutateAsync({
        domain: clean,
        description: newDomainDesc.trim() || undefined,
      })
      pushToast({
        title: `Domain @${clean} added`,
        description: 'Corporate email self-signup is now enabled for this domain.',
        tone: 'success',
      })
      setNewDomain('')
      setNewDomainDesc('')
    } catch (err) {
      pushToast({
        title: 'Could not add domain',
        description: err instanceof Error ? err.message : 'Enter a valid corporate domain.',
        tone: 'error',
      })
    }
  }

  const handleRemoveDomain = async (item: AllowedDomain) => {
    try {
      await removeDomainMutation.mutateAsync(item.id)
      pushToast({
        title: `Domain @${item.domain} removed`,
        tone: 'info',
      })
    } catch (err) {
      pushToast({
        title: 'Could not remove domain',
        description: err instanceof Error ? err.message : 'Try again.',
        tone: 'error',
      })
    }
  }

  const handleAddHost = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newHost.trim().toLowerCase()
    if (!clean) return
    try {
      await addHostMutation.mutateAsync(clean)
      pushToast({
        title: `Webhook host ${clean} allowlisted`,
        description: 'Screen 12 (API & Webhooks) now permits outbound HTTPS webhooks to this host.',
        tone: 'success',
      })
      setNewHost('')
    } catch (err) {
      pushToast({
        title: 'Invalid webhook hostname',
        description:
          err instanceof Error
            ? err.message
            : 'Use a valid hostname or wildcard (e.g. *.internal.abb).',
        tone: 'error',
      })
    }
  }

  const handleRemoveHost = async (host: string) => {
    try {
      await removeHostMutation.mutateAsync(host)
      pushToast({
        title: `Removed ${host} from SSRF allowlist`,
        tone: 'info',
      })
    } catch (err) {
      pushToast({
        title: 'Could not remove hostname',
        description: err instanceof Error ? err.message : 'Try again.',
        tone: 'error',
      })
    }
  }

  return (
    <div
      className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start"
      data-testid="domains-hosts-tab-panel"
    >
      {/* Card 1: Allowed Corporate Email Domains */}
      <section className="flex flex-col gap-5 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-kpi-mint-bg text-kpi-mint-text">
            <Building2 className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[18px] font-semibold tracking-tight text-text-primary">
              Allowed Corporate Domains (100% Internal)
            </h2>
            <p className="text-[13px] text-text-secondary">
              Self-sign-up and internal database authentication are strictly restricted to verified company domains (Zero external Google/GitHub/Microsoft SSO).
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {allowedDomains.map((dom) => (
            <div
              key={dom.id}
              data-testid={`domain-item-${dom.domain}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border-subtle bg-surface-subtle p-4"
            >
              <div className="flex items-center gap-3">
                <CheckCircle2
                  className="h-[18px] w-[18px] shrink-0 text-status-published"
                  strokeWidth={1.75}
                />
                <div className="flex flex-col">
                  <span className="font-mono text-[13.5px] font-semibold text-text-primary">
                    @{dom.domain}
                  </span>
                  <span className="text-[12px] text-text-secondary">{dom.description}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {dom.isDefault ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-3 py-1 text-[11.5px] font-semibold text-kpi-mint-text">
                    <Lock className="h-3 w-3" strokeWidth={1.75} />
                    Default Active
                  </span>
                ) : (
                  <>
                    <span className="rounded-full bg-kpi-mint-bg px-2.5 py-1 text-[11.5px] font-semibold text-kpi-mint-text">
                      Active
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveDomain(dom)}
                      aria-label={`Remove @${dom.domain}`}
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-brand-soft hover:text-brand-soft-text"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddDomain}
          className="flex flex-col gap-3 rounded-[14px] border border-border-subtle bg-surface-subtle p-4"
        >
          <span className="text-[12px] font-semibold uppercase tracking-wide text-text-secondary">
            Add Corporate Email Domain
          </span>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="@abb.com"
              aria-label="Corporate domain"
              className="h-10 rounded-[12px] border border-border-subtle bg-surface px-3 font-mono text-[13px] text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <input
              type="text"
              value={newDomainDesc}
              onChange={(e) => setNewDomainDesc(e.target.value)}
              placeholder="Label (optional)"
              aria-label="Corporate domain description"
              className="h-10 rounded-[12px] border border-border-subtle bg-surface px-3 text-[13px] text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <PillButton
              type="submit"
              variant="secondary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              loading={addDomainMutation.isPending}
              disabled={!newDomain.trim()}
            >
              Add
            </PillButton>
          </div>
        </form>
      </section>

      {/* Card 2: Webhook SSRF Allowed Hostnames */}
      <section className="flex flex-col gap-5 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-kpi-sky-bg text-kpi-sky-text">
            <Webhook className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[18px] font-semibold tracking-tight text-text-primary">
              Webhook SSRF Allowed Hostnames
            </h2>
            <p className="text-[13px] text-text-secondary">
              Out-of-the-box SSRF protection. Only HTTPS endpoints matching these hostnames or wildcard patterns can be configured on{' '}
              <Link to="/api-webhooks" className="font-semibold text-primary hover:underline">
                Screen 12 (API &amp; Webhooks)
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-[14px] bg-kpi-sky-bg p-3.5 text-kpi-sky-text">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span className="text-[12.5px] leading-snug">
            Supports exact hostnames (<code className="font-mono font-semibold">hooks.abb.com</code>) and wildcard subdomains (<code className="font-mono font-semibold">*.internal.abb</code>). Loopback and private IPv4/IPv6 ranges remain blocked.
          </span>
        </div>

        <div className="flex flex-wrap gap-2" data-testid="webhook-hosts-list">
          {allowedWebhookHosts.map((host) => (
            <span
              key={host}
              data-testid={`webhook-host-pill-${host}`}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-border-subtle bg-surface-subtle pr-1.5 pl-3.5 font-mono text-[12.5px] font-medium text-text-primary"
            >
              <span>{host}</span>
              <button
                type="button"
                onClick={() => void handleRemoveHost(host)}
                aria-label={`Remove webhook host ${host}`}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-brand-soft hover:text-brand-soft-text"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </span>
          ))}
        </div>

        <form
          onSubmit={handleAddHost}
          className="flex flex-col gap-3 rounded-[14px] border border-border-subtle bg-surface-subtle p-4"
        >
          <span className="text-[12px] font-semibold uppercase tracking-wide text-text-secondary">
            Allowlist Webhook Hostname
          </span>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={newHost}
              onChange={(e) => setNewHost(e.target.value)}
              placeholder="e.g. *.internal.abb"
              aria-label="Webhook allowed hostname"
              className="h-10 flex-1 rounded-[12px] border border-border-subtle bg-surface px-3 font-mono text-[13px] text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <PillButton
              type="submit"
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              loading={addHostMutation.isPending}
              disabled={!newHost.trim()}
            >
              Add Host
            </PillButton>
          </div>
        </form>
      </section>
    </div>
  )
}
