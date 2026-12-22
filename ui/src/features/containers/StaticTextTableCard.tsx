import { useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { flexRender, type RowSelectionState } from '@tanstack/react-table'
import {
  getCoreRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy'
import {
  Check,
  ChevronDown,
  Columns3,
  FileSpreadsheet,
  History,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import {
  AppTooltip,
  CharcoalFilterBar,
  EmptyStateCard,
  PillButton,
  ProtectedTokenText,
  SkeletonShimmer,
} from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  extractProtectedTokens,
  type ContentStatusKind,
  type StaticTextKeyRecord,
} from '@/features/containers/staticTextApi'

export interface StaticTextTableCardProps {
  items: StaticTextKeyRecord[]
  isLoading: boolean
  search: string
  onSearchChange: (val: string) => void
  statusFilter: string
  onStatusFilterChange: (val: string) => void
  localeFilter: string
  onLocaleFilterChange: (val: string) => void
  targetLocales: string[]
  filterCounts: {
    all: number
    published: number
    needs_review: number
    ai_draft: number
    missing: number
  }
  onOpenEditor: (keyId: string) => void
  onOpenHistory: (keyPath: string) => void
  onAiTranslateKeys: (keyIds: string[]) => void
  onSoftDeleteKeys: (keys: StaticTextKeyRecord[]) => void
  onExportXlsx: (keyIds?: string[]) => void
  isExporting: boolean
  canEdit: boolean
  canDelete: boolean
}

const LOCALE_PILL_STYLES: Record<
  ContentStatusKind,
  { bg: string; text: string; dot: string; suffix?: string }
> = {
  published: {
    bg: 'bg-kpi-mint-bg',
    text: 'text-kpi-mint-text',
    dot: 'bg-status-published',
  },
  approved: {
    bg: 'bg-kpi-sky-bg',
    text: 'text-kpi-sky-text',
    dot: 'bg-status-approved',
    suffix: 'Approved',
  },
  needs_review: {
    bg: 'bg-kpi-peach-bg',
    text: 'text-kpi-peach-text',
    dot: 'bg-status-review',
    suffix: 'Needs Review',
  },
  outdated: {
    bg: 'bg-kpi-peach-bg',
    text: 'text-kpi-peach-text',
    dot: 'bg-status-review',
    suffix: 'Outdated',
  },
  ai_draft: {
    bg: 'bg-kpi-cream-bg',
    text: 'text-kpi-cream-text',
    dot: 'bg-status-draft',
    suffix: 'AI Draft',
  },
  qa_error: {
    bg: 'bg-brand-soft',
    text: 'text-brand-soft-text',
    dot: 'bg-status-error',
    suffix: '⚠ Char Limit',
  },
  missing: {
    bg: 'bg-surface-hover',
    text: 'text-text-secondary',
    dot: 'bg-status-missing',
    suffix: 'Fallback',
  },
}

function getLatestMeta(item: StaticTextKeyRecord): { updatedAt: string; updatedBy: string } {
  const entries = Object.values(item.translations)
  if (entries.length === 0) {
    return { updatedAt: '2d ago', updatedBy: 'en-US Base' }
  }
  const first = entries[0]!
  return { updatedAt: first.updatedAt, updatedBy: first.updatedBy }
}

export function StaticTextTableCard({
  items,
  isLoading,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  localeFilter,
  onLocaleFilterChange,
  targetLocales,
  filterCounts,
  onOpenEditor,
  onOpenHistory,
  onAiTranslateKeys,
  onSoftDeleteKeys,
  onExportXlsx,
  isExporting,
  canEdit,
  canDelete,
}: StaticTextTableCardProps) {
  const [selectedIds, setSelectedIds] = useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({
    protectedTokens: true,
    localeStatus: true,
    updated: true,
    actions: true,
  })

  const selectedKeys = useMemo(
    () => items.filter((item) => Boolean(selectedIds[item.id])),
    [items, selectedIds],
  )
  const selectedCount = selectedKeys.length

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next: RowSelectionState = { ...prev }
      if (next[id]) {
        delete next[id]
      } else {
        next[id] = true
      }
      return next
    })
  }

  const columns = useMemo<LegacyColumnDef<StaticTextKeyRecord>[]>(
    () => [
      {
        id: 'select',
        header: ({ table: tbl }) => (
          <input
            type="checkbox"
            aria-label="Select all visible StaticText keys"
            checked={tbl.getIsAllRowsSelected()}
            onChange={tbl.getToggleAllRowsSelectedHandler()}
            className="h-4 w-4 cursor-pointer rounded-[4px] border border-border-strong accent-primary"
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.keyPath}`}
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
            className="h-4 w-4 cursor-pointer rounded-[4px] border border-border-strong accent-primary"
          />
        ),
      },
      {
        id: 'keyAndSource',
        header: 'Key Identifier & en-US Source',
        cell: ({ row }) => {
          const item = row.original
          return (
            <button
              type="button"
              onClick={() => onOpenEditor(item.id)}
              className="group/key flex max-w-[340px] cursor-pointer flex-col gap-0.5 text-left"
            >
              <span className="truncate font-mono text-[13px] font-bold text-text-primary transition-colors group-hover/key:text-primary">
                {item.keyPath}
              </span>
              <span className="line-clamp-1 text-[12.5px] text-text-secondary">
                {item.enUsValue}
              </span>
            </button>
          )
        },
      },
      {
        id: 'protectedTokens',
        header: 'Protected Tokens',
        cell: ({ row }) => {
          const tokens = extractProtectedTokens(row.original.enUsValue)
          if (tokens.length === 0) {
            return <span className="text-[12px] text-text-muted">—</span>
          }
          return (
            <div className="flex max-w-[230px] flex-wrap items-center gap-1">
              {tokens.slice(0, 4).map((tok) => (
                <ProtectedTokenText key={tok} text={tok} />
              ))}
              {tokens.length > 4 && (
                <span className="tabular-nums rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-text-secondary">
                  +{tokens.length - 4}
                </span>
              )}
            </div>
          )
        },
      },
      {
        id: 'localeStatus',
        header: 'Per-Locale Status',
        cell: ({ row }) => {
          const item = row.original
          const entries = Object.values(item.translations)
          const visibleEntries =
            localeFilter !== 'all'
              ? entries.filter((e) => e.locale === localeFilter)
              : entries.slice(0, 4)
          const remaining = Math.max(0, targetLocales.length - visibleEntries.length)

          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex h-6 items-center gap-1 rounded-full border border-border-subtle bg-surface-subtle px-2 font-mono text-[11px] font-semibold text-text-primary">
                en-US
              </span>
              {visibleEntries.map((entry) => {
                const isCharOver = entry.value.length > item.maxLength
                const statusKey: ContentStatusKind =
                  isCharOver && entry.status === 'qa_error' ? 'qa_error' : entry.status
                const cfg = LOCALE_PILL_STYLES[statusKey]
                const label =
                  isCharOver && statusKey === 'qa_error'
                    ? `${entry.locale} ⚠ Char Limit`
                    : cfg.suffix
                      ? `${entry.locale} ${cfg.suffix}`
                      : entry.locale
                return (
                  <AppTooltip
                    key={entry.locale}
                    content={
                      entry.value
                        ? `${entry.locale}: ${entry.value}`
                        : `${entry.locale}: Using automatic en-US fallback`
                    }
                  >
                    <span
                      className={cn(
                        'inline-flex h-6 items-center gap-1.5 rounded-full px-2 font-mono text-[11px] font-semibold',
                        cfg.bg,
                        cfg.text,
                      )}
                    >
                      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', cfg.dot)} />
                      <span>{label}</span>
                    </span>
                  </AppTooltip>
                )
              })}
              {localeFilter === 'all' && remaining > 0 && (
                <AppTooltip content={`${remaining} additional target locales`}>
                  <span className="tabular-nums inline-flex h-6 items-center rounded-full bg-surface-subtle px-2 font-mono text-[11px] font-semibold text-text-secondary">
                    +{remaining}
                  </span>
                </AppTooltip>
              )}
            </div>
          )
        },
      },
      {
        id: 'updated',
        header: 'Updated',
        cell: ({ row }) => {
          const meta = getLatestMeta(row.original)
          return (
            <div className="flex flex-col">
              <span className="tabular-nums text-[12.5px] font-medium text-text-primary">
                {meta.updatedAt}
              </span>
              <span className="truncate text-[11.5px] text-text-muted">{meta.updatedBy}</span>
            </div>
          )
        },
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="flex items-center justify-end gap-1 opacity-100 transition-opacity duration-150 md:opacity-0 md:group-hover/row:opacity-100 md:group-focus-within/row:opacity-100">
              {canEdit && (
                <AppTooltip content="AI Translate Key">
                  <button
                    type="button"
                    aria-label={`AI Translate ${item.keyPath}`}
                    onClick={() => onAiTranslateKeys([item.id])}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-primary"
                  >
                    <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </AppTooltip>
              )}
              <AppTooltip content="Open Split Editor">
                <button
                  type="button"
                  aria-label={`Edit ${item.keyPath}`}
                  onClick={() => onOpenEditor(item.id)}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </AppTooltip>
              <AppTooltip content="Audit History">
                <button
                  type="button"
                  aria-label={`History for ${item.keyPath}`}
                  onClick={() => onOpenHistory(item.keyPath)}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                >
                  <History className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </AppTooltip>
              {canDelete && (
                <AppTooltip content="Soft Delete Key">
                  <button
                    type="button"
                    aria-label={`Soft Delete ${item.keyPath}`}
                    onClick={() => onSoftDeleteKeys([item])}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-brand-soft hover:text-brand-soft-text"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </AppTooltip>
              )}
            </div>
          )
        },
      },
    ],
    [
      localeFilter,
      targetLocales.length,
      canEdit,
      canDelete,
      onOpenEditor,
      onOpenHistory,
      onAiTranslateKeys,
      onSoftDeleteKeys,
    ],
  )

  const table = useLegacyTable({
    data: items,
    columns,
    getRowId: (row) => row.id,
    state: { columnVisibility, rowSelection: selectedIds },
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setSelectedIds,
    getCoreRowModel: getCoreRowModel(),
  })

  const filterOptions = [
    { id: 'all', label: 'All Keys', count: filterCounts.all },
    { id: 'published', label: 'Published', count: filterCounts.published },
    { id: 'needs_review', label: 'Needs Review', count: filterCounts.needs_review },
    { id: 'ai_draft', label: 'AI Draft', count: filterCounts.ai_draft },
    { id: 'missing', label: 'Missing / Fallback', count: filterCounts.missing },
  ]

  const toggleableColumns = [
    { id: 'protectedTokens', label: 'Protected Tokens' },
    { id: 'localeStatus', label: 'Per-Locale Status' },
    { id: 'updated', label: 'Updated' },
    { id: 'actions', label: 'Actions' },
  ]

  return (
    <>
      <section className="rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)]">
        {/* Unified Toolbar */}
        <div className="flex flex-col gap-3 pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-[380px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search keys, en-US text, or symbols (π, λ)..."
                aria-label="Search StaticText keys"
                className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle pr-4 pl-10 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Locale Dropdown */}
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Filter by target locale"
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-text-primary transition-colors hover:bg-surface-hover"
                  >
                    <span>
                      Locale:{' '}
                      <span className="font-mono">
                        {localeFilter === 'all' ? `All ${targetLocales.length}` : localeFilter}
                      </span>
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.75} />
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-52 rounded-[16px] border border-border-subtle bg-surface-elevated p-1.5 shadow-[var(--shadow-floating)]"
                  >
                    <button
                      type="button"
                      onClick={() => onLocaleFilterChange('all')}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-2 text-[12.5px] font-semibold transition-colors hover:bg-surface-hover',
                        localeFilter === 'all' ? 'text-primary' : 'text-text-primary',
                      )}
                    >
                      <span>All {targetLocales.length} Locales</span>
                      {localeFilter === 'all' && <Check className="h-3.5 w-3.5" />}
                    </button>
                    <div className="my-1 h-px bg-border-subtle" />
                    <div className="max-h-56 overflow-y-auto">
                      {targetLocales.map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => onLocaleFilterChange(loc)}
                          className={cn(
                            'flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-1.5 font-mono text-[12px] transition-colors hover:bg-surface-hover',
                            localeFilter === loc
                              ? 'font-semibold text-primary'
                              : 'text-text-secondary',
                          )}
                        >
                          <span>{loc}</span>
                          {localeFilter === loc && <Check className="h-3.5 w-3.5" />}
                        </button>
                      ))}
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>

              {/* Columns Visibility Radix Popover */}
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Toggle table columns"
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-text-primary transition-colors hover:bg-surface-hover"
                  >
                    <Columns3 className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.75} />
                    <span>Columns</span>
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-56 rounded-[16px] border border-border-subtle bg-surface-elevated p-2 shadow-[var(--shadow-floating)]"
                  >
                    <p className="px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
                      Visible Columns
                    </p>
                    <div className="flex flex-col gap-0.5">
                      {toggleableColumns.map((col) => {
                        const visible = columnVisibility[col.id] !== false
                        return (
                          <button
                            key={col.id}
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={visible}
                            onClick={() =>
                              setColumnVisibility((prev: Record<string, boolean>) => ({
                                ...prev,
                                [col.id]: !(prev[col.id] !== false),
                              }))
                            }
                            className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-2 text-[12.5px] font-medium text-text-primary transition-colors hover:bg-surface-hover"
                          >
                            <span>{col.label}</span>
                            <span
                              className={cn(
                                'flex h-4 w-4 items-center justify-center rounded-[5px] border transition-colors',
                                visible
                                  ? 'border-primary bg-primary text-on-primary'
                                  : 'border-border-strong bg-surface',
                              )}
                            >
                              {visible && <Check className="h-3 w-3" strokeWidth={2.25} />}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>

              {/* Export .xlsx Pill */}
              <PillButton
                variant="secondary"
                size="sm"
                leftIcon={<FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => onExportXlsx()}
                disabled={isExporting}
              >
                {isExporting ? 'Exporting...' : 'Export .xlsx'}
              </PillButton>
            </div>
          </div>

          <CharcoalFilterBar
            chips={filterOptions}
            activeChipId={statusFilter}
            onChipChange={onStatusFilterChange}
            layoutGroupId="statictext-status-filter"
          />
        </div>

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="flex flex-col gap-2.5 pt-2" aria-busy="true">
            {Array.from({ length: 5 }).map((_, idx) => (
              <SkeletonShimmer key={idx} className="h-14 w-full rounded-[14px]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyStateCard
            icon={<Search className="h-6 w-6" strokeWidth={1.75} />}
            title="No StaticText Keys Match"
            description="Adjust your search query, status filter, or target locale filter to view matching keys."
            ctaLabel="Reset Filters"
            onCtaClick={() => {
              onSearchChange('')
              onStatusFilterChange('all')
              onLocaleFilterChange('all')
            }}
          />
        ) : (
          <>
            {/* Desktop Table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr
                      key={headerGroup.id}
                      className="border-b border-border-subtle text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted"
                    >
                      {headerGroup.headers.map((header) => (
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
                  {table.getRowModel().rows.map((row) => {
                    const isSelected = Boolean(selectedIds[row.original.id])
                    return (
                      <tr
                        key={row.id}
                        className={cn(
                          'group/row h-[56px] border-b border-border-subtle transition-colors last:border-b-0 hover:bg-surface-hover/70',
                          isSelected && 'bg-brand-soft/40',
                        )}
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
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Key Cards (< 768px) */}
            <div className="flex flex-col gap-3 md:hidden" data-testid="mobile-key-cards">
              {items.map((item) => {
                const tokens = extractProtectedTokens(item.enUsValue)
                const entries = Object.values(item.translations).slice(0, 3)
                const isSelected = Boolean(selectedIds[item.id])

                return (
                  <article
                    key={item.id}
                    className={cn(
                      'flex flex-col gap-2.5 rounded-[14px] border border-border-subtle bg-surface-subtle/50 p-3.5 transition-colors',
                      isSelected && 'border-primary/40 bg-brand-soft/30',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.keyPath}`}
                          checked={isSelected}
                          onChange={() => toggleRow(item.id)}
                          className="h-5 w-5 shrink-0 cursor-pointer rounded-[4px] border border-border-strong accent-primary"
                        />
                        <button
                          type="button"
                          onClick={() => onOpenEditor(item.id)}
                          className="min-h-[44px] min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <p className="truncate font-mono text-[13px] font-bold text-text-primary">
                            {item.keyPath}
                          </p>
                          <p className="line-clamp-2 text-[12.5px] text-text-secondary">
                            {item.enUsValue}
                          </p>
                        </button>
                      </div>
                    </div>

                    {tokens.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {tokens.map((tok) => (
                          <ProtectedTokenText key={tok} text={tok} />
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="inline-flex h-6 items-center rounded-full bg-surface px-2 font-mono text-[11px] font-semibold text-text-primary">
                          en-US
                        </span>
                        {entries.map((entry) => {
                          const cfg = LOCALE_PILL_STYLES[entry.status]
                          return (
                            <span
                              key={entry.locale}
                              className={cn(
                                'inline-flex h-6 items-center gap-1 rounded-full px-2 font-mono text-[11px] font-semibold',
                                cfg.bg,
                                cfg.text,
                              )}
                            >
                              <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                              <span>{entry.locale}</span>
                            </span>
                          )
                        })}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${item.keyPath}`}
                          onClick={() => onOpenEditor(item.id)}
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            aria-label={`Soft Delete ${item.keyPath}`}
                            onClick={() => onSoftDeleteKeys([item])}
                            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-brand-soft hover:text-brand-soft-text"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </>
        )}
      </section>

      {/* Floating Bulk Selection Action Bar */}
      <AnimatePresence>
        {selectedCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            role="region"
            aria-label="Bulk selection actions"
            className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-full bg-chip-active-bg px-4 py-2.5 text-chip-active-text shadow-[var(--shadow-floating)]"
          >
            <span className="tabular-nums px-2 text-[13px] font-semibold">
              {selectedCount} key{selectedCount === 1 ? '' : 's'} selected
            </span>

            {canEdit && (
              <PillButton
                variant="primary"
                size="sm"
                leftIcon={<Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => onAiTranslateKeys(selectedKeys.map((k) => k.id))}
              >
                AI Translate Selected
              </PillButton>
            )}

            <PillButton
              variant="secondary"
              size="sm"
              leftIcon={<FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => onExportXlsx(selectedKeys.map((k) => k.id))}
              disabled={isExporting}
            >
              Export Selected .xlsx
            </PillButton>

            {canDelete && (
              <button
                type="button"
                onClick={() => onSoftDeleteKeys(selectedKeys)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-brand-soft px-3 text-[12px] font-semibold text-brand-soft-text transition-opacity hover:opacity-90"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Soft Delete</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Clear selection"
              onClick={() => setSelectedIds({})}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
