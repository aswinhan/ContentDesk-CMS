import { useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { flexRender } from '@tanstack/react-table'
import {
  getCoreRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy'
import { Check, ChevronDown, Copy, Plus, Search } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useSearchParams } from 'react-router'
import { useAuth, usePermissions } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import {
  AppTooltip,
  CharcoalFilterBar,
  EmptyStateCard,
  PillButton,
  SkeletonShimmer,
  SlidingTabs,
  SpringSwitch,
} from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import { GlossaryTermModal } from '@/features/language-hub/GlossaryTermModal'
import {
  useGlossaryTerms,
  useTranslationMemory,
  useUpdateGlossaryTerm,
  type GlossaryEntryRecord,
} from '@/features/language-hub/languageHubApi'
import { mockProjects } from '@/mocks/db'

const RULE_TYPE_LABELS: Record<
  GlossaryEntryRecord['ruleType'],
  { label: string; bg: string; text: string }
> = {
  non_translatable: {
    label: 'Non-Translatable',
    bg: 'bg-kpi-sky-bg',
    text: 'text-kpi-sky-text',
  },
  protected_symbol: {
    label: 'Protected Symbols',
    bg: 'bg-kpi-sky-bg',
    text: 'text-kpi-sky-text',
  },
  approved_equivalent: {
    label: 'Approved Equivalent',
    bg: 'bg-kpi-mint-bg',
    text: 'text-kpi-mint-text',
  },
  forbidden: {
    label: 'Forbidden',
    bg: 'bg-brand-soft',
    text: 'text-brand-soft-text',
  },
}

export function LanguageHubPage() {
  const { user } = useAuth()
  const { hasPermission } = usePermissions()
  const [searchParams, setSearchParams] = useSearchParams()
  const pushToast = useUiShellStore((s) => s.pushToast)

  const activeTab = searchParams.get('tab') === 'tm' ? 'tm' : 'glossary'
  const isAdmin = user?.roleName === 'Admin'
  const canManageGlossary = hasPermission('glossary.manage') || isAdmin

  const [selectedProjectId, setSelectedProjectId] = useState('proj-zelda')
  const [glossaryFilter, setGlossaryFilter] = useState('all')
  const [glossarySearch, setGlossarySearch] = useState('')
  const [tmSearch, setTmSearch] = useState('')
  const [addTermOpen, setAddTermOpen] = useState(false)

  const glossaryQuery = useGlossaryTerms(selectedProjectId, glossaryFilter, glossarySearch)
  const tmQuery = useTranslationMemory(selectedProjectId, tmSearch)
  const updateGlossaryMutation = useUpdateGlossaryTerm()

  const glossaryItems = glossaryQuery.data?.items ?? []
  const tmItems = tmQuery.data?.items ?? []
  const totalGlossary = glossaryQuery.data?.summary.totalGlossaryTerms ?? 1420
  const totalTm = glossaryQuery.data?.summary.totalTmPairs ?? 8940

  const selectedProjectName =
    mockProjects.find((p) => p.id === selectedProjectId)?.name ?? 'Zelda'

  const handleTabChange = (next: string) => {
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        p.set('tab', next)
        return p
      },
      { replace: true },
    )
  }

  const glossaryColumns = useMemo<LegacyColumnDef<GlossaryEntryRecord>[]>(
    () => [
      {
        id: 'term',
        header: 'Term',
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="flex flex-col gap-0.5">
              <span
                className={cn(
                  'font-semibold text-[13.5px] text-text-primary',
                  item.overriddenByProject && 'line-through opacity-60',
                )}
              >
                {item.term}
              </span>
              <span className="text-[11.5px] text-text-muted">{item.domain}</span>
            </div>
          )
        },
      },
      {
        id: 'ruleType',
        header: 'Rule Type',
        cell: ({ row }) => {
          const cfg = RULE_TYPE_LABELS[row.original.ruleType]
          return (
            <span
              className={cn(
                'inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold',
                cfg.bg,
                cfg.text,
              )}
            >
              {cfg.label}
            </span>
          )
        },
      },
      {
        id: 'scope',
        header: 'Scope',
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold',
                  item.scope === 'global'
                    ? 'bg-surface-subtle text-text-secondary'
                    : 'bg-kpi-peach-bg text-kpi-peach-text',
                )}
              >
                {item.scopeLabel}
              </span>
              {item.overriddenByProject && (
                <span className="rounded-full bg-kpi-cream-bg px-2 py-0.5 text-[10.5px] font-semibold text-kpi-cream-text">
                  Overridden by {selectedProjectName}
                </span>
              )}
            </div>
          )
        },
      },
      {
        id: 'equivalents',
        header: 'Locale Equivalents',
        cell: ({ row }) => {
          const item = row.original
          const pairs = Object.entries(item.equivalents)
          return (
            <div className="flex flex-wrap gap-1.5">
              {item.forbidden && (
                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-soft-text">
                  Use: {item.preferredTranslation}
                </span>
              )}
              {pairs.slice(0, 2).map(([loc, val]) => (
                <span
                  key={loc}
                  className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-subtle px-2.5 py-0.5 text-[11.5px] text-text-primary"
                >
                  <span className="font-mono text-[10.5px] font-semibold text-text-muted">
                    {loc}
                  </span>
                  <span>{val}</span>
                </span>
              ))}
              {pairs.length > 2 && (
                <AppTooltip
                  content={pairs
                    .slice(2)
                    .map(([loc, val]) => `${loc}: ${val}`)
                    .join(' • ')}
                >
                  <span className="inline-flex cursor-default items-center rounded-full border border-border-subtle bg-kpi-sky-bg px-2.5 py-0.5 text-[11px] font-semibold text-kpi-sky-text">
                    +{pairs.length - 2} more
                  </span>
                </AppTooltip>
              )}
            </div>
          )
        },
      },
      {
        id: 'usage',
        header: 'Usage',
        cell: ({ row }) => (
          <span className="tabular-nums font-mono text-[12.5px] font-semibold text-text-secondary">
            {row.original.usageCount.toLocaleString()}
          </span>
        ),
      },
      {
        id: 'active',
        header: 'Active',
        cell: ({ row }) => {
          const item = row.original
          const lockedGlobal = item.scope === 'global' && !isAdmin
          return (
            <AppTooltip
              content={
                lockedGlobal
                  ? 'Global Corporate Base terms can only be modified by Admins'
                  : 'Toggle glossary rule enforcement'
              }
            >
              <div>
                <SpringSwitch
                  checked={item.enabled}
                  disabled={!canManageGlossary || lockedGlobal}
                  aria-label={`Toggle ${item.term} (${item.scopeLabel})`}
                  onCheckedChange={(checked) => {
                    void updateGlossaryMutation.mutateAsync({
                      termId: item.id,
                      enabled: checked,
                    })
                  }}
                />
              </div>
            </AppTooltip>
          )
        },
      },
    ],
    [selectedProjectName, isAdmin, canManageGlossary, updateGlossaryMutation],
  )

  const glossaryTable = useLegacyTable({
    data: glossaryItems,
    columns: glossaryColumns,
    getCoreRowModel: getCoreRowModel(),
  })

  const glossaryFilterChips = [
    { id: 'all', label: `All Terms (Global + ${selectedProjectName})` },
    { id: 'global', label: 'Global Corporate Base' },
    { id: 'override', label: `${selectedProjectName} Overrides` },
    { id: 'non_translatable', label: 'Non-Translatable' },
    { id: 'forbidden', label: 'Forbidden Terms' },
  ]

  return (
    <div className="flex flex-col gap-5 pb-12">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-text-primary">
            Brand Language Hub
          </h1>
          <p className="mt-1 text-[13.5px] text-text-secondary">
            Global corporate terminology base with project-specific overrides injected automatically
            into every StaticText AI run.
          </p>
        </div>

        {canManageGlossary && (
          <PillButton
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => setAddTermOpen(true)}
          >
            Add Glossary Term
          </PillButton>
        )}
      </section>

      {/* SlidingTabs */}
      <SlidingTabs
        layoutId="language-hub-tabs"
        value={activeTab}
        onValueChange={handleTabChange}
        items={[
          {
            id: 'glossary',
            label: `Glossary (${totalGlossary.toLocaleString()} terms)`,
          },
          {
            id: 'tm',
            label: `Translation Memory (${totalTm.toLocaleString()} pairs)`,
          },
        ]}
      />

      <AnimatePresence mode="wait">
        {activeTab === 'glossary' ? (
          <motion.section
            key="tab-glossary"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)]"
          >
            {/* Toolbar */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-[360px]">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
                    strokeWidth={1.75}
                  />
                  <input
                    type="search"
                    value={glossarySearch}
                    onChange={(e) => setGlossarySearch(e.target.value)}
                    placeholder="Search glossary terms or equivalents..."
                    aria-label="Search glossary"
                    className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle pr-4 pl-10 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </div>

                {/* Project Switcher */}
                <Popover.Root>
                  <Popover.Trigger asChild>
                    <button
                      type="button"
                      aria-label="Select project override context"
                      className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-text-primary hover:bg-surface-hover"
                    >
                      <span>Project Context: {selectedProjectName}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      align="end"
                      sideOffset={6}
                      className="z-50 w-52 rounded-[16px] border border-border-subtle bg-surface-elevated p-1.5 shadow-[var(--shadow-floating)]"
                    >
                      {mockProjects.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedProjectId(p.id)}
                          className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-1.5 text-[12.5px] font-medium text-text-primary hover:bg-surface-hover"
                        >
                          <span>{p.name}</span>
                          {selectedProjectId === p.id && (
                            <Check className="h-3.5 w-3.5 text-primary" />
                          )}
                        </button>
                      ))}
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </div>

              <CharcoalFilterBar
                chips={glossaryFilterChips}
                activeChipId={glossaryFilter}
                onChipChange={setGlossaryFilter}
                layoutGroupId="glossary-filter"
              />
            </div>

            {glossaryQuery.isLoading ? (
              <div className="flex flex-col gap-2.5" aria-busy="true">
                <SkeletonShimmer className="h-12 w-full rounded-[12px]" />
                <SkeletonShimmer className="h-12 w-full rounded-[12px]" />
                <SkeletonShimmer className="h-12 w-full rounded-[12px]" />
              </div>
            ) : glossaryItems.length === 0 ? (
              <EmptyStateCard
                icon={<Search className="h-6 w-6" strokeWidth={1.75} />}
                title="No Glossary Terms Match"
                description="Reset your search query or filter chip to view corporate and project terms."
                ctaLabel="Reset Filters"
                onCtaClick={() => {
                  setGlossarySearch('')
                  setGlossaryFilter('all')
                }}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    {glossaryTable.getHeaderGroups().map((hg) => (
                      <tr
                        key={hg.id}
                        className="border-b border-border-subtle text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted"
                      >
                        {hg.headers.map((header) => (
                          <th key={header.id} className="px-3 py-3 first:pl-2 last:pr-2">
                            {header.isPlaceholder
                              ? null
                              : flexRender(header.column.columnDef.header, header.getContext())}
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {glossaryTable.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        className="h-[56px] border-b border-border-subtle transition-colors last:border-b-0 hover:bg-surface-hover/70"
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td
                            key={cell.id}
                            className="px-3 py-2.5 align-middle first:pl-2 last:pr-2"
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.section>
        ) : (
          <motion.section
            key="tab-tm"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)]"
          >
            <div className="relative w-full sm:max-w-[380px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={tmSearch}
                onChange={(e) => setTmSearch(e.target.value)}
                placeholder="Search Translation Memory pairs..."
                aria-label="Search Translation Memory"
                className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle pr-4 pl-10 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>

            {tmQuery.isLoading ? (
              <div className="flex flex-col gap-2.5" aria-busy="true">
                <SkeletonShimmer className="h-14 w-full rounded-[12px]" />
                <SkeletonShimmer className="h-14 w-full rounded-[12px]" />
              </div>
            ) : tmItems.length === 0 ? (
              <EmptyStateCard
                icon={<Search className="h-6 w-6" strokeWidth={1.75} />}
                title="No Translation Memory Matches"
                description="No approved translation pairs match your search query."
                ctaLabel="Clear Search"
                onCtaClick={() => setTmSearch('')}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border-subtle text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
                      <th className="px-3 py-3 pl-2">en-US Source</th>
                      <th className="px-3 py-3">Locale</th>
                      <th className="px-3 py-3">Approved Target</th>
                      <th className="px-3 py-3">Scope</th>
                      <th className="px-3 py-3">Usage</th>
                      <th className="px-3 py-3">Approved By</th>
                      <th className="px-3 py-3 pr-2 text-right">Copy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tmItems.map((tm) => (
                      <tr
                        key={tm.id}
                        className="h-[56px] border-b border-border-subtle transition-colors last:border-b-0 hover:bg-surface-hover/70"
                      >
                        <td className="max-w-[260px] px-3 py-2.5 pl-2 text-[13px] text-text-primary">
                          {tm.sourceText}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-text-primary">
                            {tm.targetLocale}
                          </span>
                        </td>
                        <td className="max-w-[280px] px-3 py-2.5 text-[13px] font-medium text-text-primary">
                          {tm.targetText}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={cn(
                              'inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold',
                              tm.scope === 'global'
                                ? 'bg-surface-subtle text-text-secondary'
                                : 'bg-kpi-peach-bg text-kpi-peach-text',
                            )}
                          >
                            {tm.scopeLabel}
                          </span>
                        </td>
                        <td className="tabular-nums px-3 py-2.5 font-mono text-[12.5px] font-semibold text-text-secondary">
                          {tm.usageCount}
                        </td>
                        <td className="px-3 py-2.5 text-[12.5px] text-text-secondary">
                          {tm.approvedBy}
                        </td>
                        <td className="px-3 py-2.5 pr-2 text-right">
                          <button
                            type="button"
                            aria-label={`Copy ${tm.targetLocale} translation`}
                            onClick={() => {
                              void navigator.clipboard?.writeText(tm.targetText)
                              pushToast({
                                title: 'Copied TM target',
                                description: `${tm.targetLocale} pair copied to clipboard.`,
                                tone: 'success',
                              })
                            }}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                          >
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <GlossaryTermModal
        open={addTermOpen}
        onOpenChange={setAddTermOpen}
        defaultProjectId={selectedProjectId}
      />
    </div>
  )
}
