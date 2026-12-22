import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Eye,
  FileCode2,
  Globe,
  Info,
  Layers,
  LayoutGrid,
  List,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import {
  AppTooltip,
  CharcoalFilterBar,
  EmptyStateCard,
  PastelKpiCard,
  PillButton,
  SkeletonShimmer,
  StatusPill,
} from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import { SvgPreviewModal } from '@/features/containers/SvgPreviewModal'
import {
  formatShortSha256,
  sanitizeSvgMarkup,
  useSvgAssets,
  type SvgAssetRecord,
} from '@/features/containers/svgAssetsApi'

export interface SvgGalleryTabProps {
  projectId: string
  envId: string
  containerId: string
  targetLocales: string[]
  onManageLocales: (assetId: string) => void
}

export function SvgGalleryTab({
  projectId,
  envId,
  containerId,
  targetLocales,
  onManageLocales,
}: SvgGalleryTabProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [previewLocale, setPreviewLocale] = useState('en-US')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [zoomAsset, setZoomAsset] = useState<SvgAssetRecord | null>(null)
  const [copiedAssetId, setCopiedAssetId] = useState<string | null>(null)

  const svgQuery = useSvgAssets(projectId, envId, containerId, { search, filter })
  const items = svgQuery.data?.items ?? []
  const summary = svgQuery.data?.summary

  const filterChips = [
    { id: 'all', label: 'All SVG Keys', count: summary?.filterCounts.all ?? 46 },
    {
      id: 'fully_localized',
      label: 'Fully Localized',
      count: summary?.filterCounts.fully_localized ?? 18,
    },
    {
      id: 'partial_fallback',
      label: 'Partial / Fallback',
      count: summary?.filterCounts.partial_fallback ?? 28,
    },
    {
      id: 'updated_week',
      label: 'Updated This Week',
      count: summary?.filterCounts.updated_week ?? 6,
    },
  ]

  const allPreviewLocales = ['en-US', ...targetLocales]

  const handleCopySha = async (asset: SvgAssetRecord) => {
    try {
      await navigator.clipboard?.writeText(asset.sha256)
    } catch {
      // Ignore clipboard errors in headless environments
    }
    setCopiedAssetId(asset.id)
    pushToast({
      title: 'SHA-256 copied',
      description: `${asset.keyPath} (${formatShortSha256(asset.sha256)})`,
      tone: 'success',
    })
    window.setTimeout(() => {
      setCopiedAssetId((prev) => (prev === asset.id ? null : prev))
    }, 1500)
  }

  return (
    <div className="flex flex-col gap-5">
      {/* 4-Column Pastel KPI Strip */}
      <section
        aria-label="SVG Assets KPIs"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0, ease: [0.22, 1, 0.36, 1] }}
        >
          <PastelKpiCard
            slot="sky"
            label="Total SVG Keys"
            value={summary?.totalSvgKeys ?? 46}
            subtitle="en-US mandatory base"
            icon={<FileCode2 className="h-5 w-5" strokeWidth={1.75} />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.035, ease: [0.22, 1, 0.36, 1] }}
        >
          <PastelKpiCard
            slot="mint"
            label="Localized SVG Variants"
            value={summary?.localizedVariants ?? 388}
            subtitle="Manual per-locale uploads"
            icon={<Layers className="h-5 w-5" strokeWidth={1.75} />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
        >
          <PastelKpiCard
            slot="cream"
            label="Using en-US Fallback"
            value={summary?.fallbackCount ?? 164}
            subtitle="Auto-fallback active"
            icon={<Globe className="h-5 w-5" strokeWidth={1.75} />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.105, ease: [0.22, 1, 0.36, 1] }}
        >
          <PastelKpiCard
            slot="peach"
            label="Security & Format Policy"
            value=".SVG Only"
            subtitle="PNG/JPG blocked • Script tags stripped"
            icon={<ShieldCheck className="h-5 w-5" strokeWidth={1.75} />}
          />
        </motion.div>
      </section>

      {/* Filter & Gallery Card */}
      <section className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)]">
        {/* Unified Toolbar */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-[380px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SVG key IDs, diagram names, or SHA-256..."
                aria-label="Search SVG assets"
                className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle pr-4 pl-10 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Preview Locale Dropdown */}
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Preview Locale"
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-text-primary transition-colors hover:bg-surface-hover"
                  >
                    <span>
                      Preview Locale:{' '}
                      <span className="font-mono text-primary">{previewLocale}</span>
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
                    <p className="px-2.5 py-1 text-[11px] font-semibold tracking-[0.06em] uppercase text-text-muted">
                      Preview Locale
                    </p>
                    <div className="max-h-60 overflow-y-auto">
                      {allPreviewLocales.map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setPreviewLocale(loc)}
                          className={cn(
                            'flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-1.5 font-mono text-[12px] transition-colors hover:bg-surface-hover',
                            previewLocale === loc
                              ? 'font-semibold text-primary'
                              : 'text-text-secondary',
                          )}
                        >
                          <span>{loc === 'en-US' ? 'en-US (Base)' : loc}</span>
                          {previewLocale === loc && <Check className="h-3.5 w-3.5" />}
                        </button>
                      ))}
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>

              {/* Grid / List Toggle */}
              <div
                role="group"
                aria-label="Gallery view mode"
                className="inline-flex h-9 items-center rounded-full border border-border-subtle bg-surface-subtle p-1"
              >
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                  className={cn(
                    'inline-flex h-7 w-8 cursor-pointer items-center justify-center rounded-full transition-colors',
                    viewMode === 'grid'
                      ? 'bg-chip-active-bg text-chip-active-text'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                  className={cn(
                    'inline-flex h-7 w-8 cursor-pointer items-center justify-center rounded-full transition-colors',
                    viewMode === 'list'
                      ? 'bg-chip-active-bg text-chip-active-text'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  <List className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </div>

          <CharcoalFilterBar
            chips={filterChips}
            activeChipId={filter}
            onChipChange={setFilter}
            layoutGroupId="svg-gallery-filter"
          />
        </div>

        {/* Loading Skeleton */}
        {svgQuery.isLoading ? (
          <div
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
            aria-busy="true"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-3 rounded-[16px] border border-border-subtle p-4"
              >
                <SkeletonShimmer className="h-[140px] w-full rounded-[14px]" />
                <SkeletonShimmer className="h-4 w-48 rounded-[8px]" />
                <SkeletonShimmer className="h-6 w-36 rounded-full" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyStateCard
            icon={<FileCode2 className="h-6 w-6" strokeWidth={1.75} />}
            title="No SVG Assets Match"
            description="Adjust your search query or filter chip to view matching vector schematics."
            ctaLabel="Reset Filters"
            onCtaClick={() => {
              setSearch('')
              setFilter('all')
            }}
          />
        ) : (
          <AnimatePresence mode="wait">
            {viewMode === 'grid' ? (
              <motion.div
                key="svg-grid"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
                data-testid="svg-gallery-grid"
              >
                {items.map((asset) => {
                  const hasVariantForPreview =
                    previewLocale === 'en-US' ||
                    Boolean(asset.localeSvgs?.[previewLocale]) ||
                    asset.localizedLocales.includes(previewLocale)
                  const rawSvg =
                    previewLocale !== 'en-US' && asset.localeSvgs?.[previewLocale]
                      ? asset.localeSvgs[previewLocale]!
                      : asset.enUsSvg
                  const { sanitized } = sanitizeSvgMarkup(rawSvg)
                  const isFallbackPreview = previewLocale !== 'en-US' && !hasVariantForPreview
                  const isCopied = copiedAssetId === asset.id

                  return (
                    <motion.article
                      key={asset.id}
                      whileHover={{ y: -2 }}
                      transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                      className="group/svg flex flex-col justify-between gap-3.5 rounded-[16px] border border-border-subtle bg-surface p-4 shadow-[var(--shadow-resting)] transition-shadow hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]"
                    >
                      {/* 140px Engineering Grid Preview Well */}
                      <div
                        className="relative flex h-[140px] items-center justify-center overflow-hidden rounded-[14px] border border-border-subtle p-4 text-text-primary"
                        style={{
                          backgroundImage:
                            'linear-gradient(to right, var(--color-border-subtle) 1px, transparent 1px), linear-gradient(to bottom, var(--color-border-subtle) 1px, transparent 1px)',
                          backgroundSize: '16px 16px',
                          backgroundColor: 'var(--color-surface-subtle)',
                        }}
                      >
                        <div
                          className="h-full w-full transition-transform duration-200 ease-[var(--ease-tactile-snap)] group-hover/svg:scale-[1.03] [&>svg]:h-full [&>svg]:w-full"
                          dangerouslySetInnerHTML={{ __html: sanitized }}
                        />

                        {/* Top-right .SVG • size pill */}
                        <span className="tabular-nums absolute top-2.5 right-2.5 rounded-full border border-border-subtle bg-surface/95 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-text-secondary backdrop-blur-xs">
                          .SVG • {asset.sizeKb ?? 14} KB
                        </span>

                        {/* Fallback badge when previewing missing locale */}
                        {isFallbackPreview && (
                          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-surface-hover px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-text-secondary">
                            <span className="h-1.5 w-1.5 rounded-full bg-status-missing" />
                            en-US Fallback
                          </span>
                        )}

                        {/* Hover Eye-Zoom Overlay */}
                        <AppTooltip content="Zoom Inline SVG Preview">
                          <button
                            type="button"
                            aria-label={`Zoom ${asset.keyPath}`}
                            onClick={() => setZoomAsset(asset)}
                            className="absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface/95 text-text-primary opacity-0 shadow-[var(--shadow-resting)] transition-all duration-150 group-hover/svg:opacity-100 hover:bg-surface-hover focus-visible:opacity-100"
                          >
                            <Eye className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        </AppTooltip>
                      </div>

                      {/* Key ID + Title */}
                      <div className="flex flex-col gap-0.5">
                        <h3 className="truncate font-mono text-[13.5px] font-bold text-text-primary">
                          {asset.keyPath}
                        </h3>
                        {asset.title && (
                          <p className="truncate text-[12px] text-text-secondary">{asset.title}</p>
                        )}
                      </div>

                      {/* Locale Coverage Pills */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-kpi-mint-bg px-2 font-mono text-[11px] font-semibold text-kpi-mint-text">
                          <span className="h-1.5 w-1.5 rounded-full bg-status-published" />
                          en-US
                        </span>
                        {asset.localizedLocales.slice(0, 3).map((loc) => (
                          <span
                            key={loc}
                            className="inline-flex h-6 items-center gap-1 rounded-full bg-kpi-mint-bg px-2 font-mono text-[11px] font-semibold text-kpi-mint-text"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-status-published" />
                            {loc}
                          </span>
                        ))}
                        {asset.fallbackLocales.length > 0 && (
                          <span className="tabular-nums inline-flex h-6 items-center rounded-full border border-dashed border-border-strong bg-surface-subtle px-2.5 font-mono text-[11px] font-medium text-text-secondary">
                            +{asset.fallbackLocales.length} en-US fallback
                          </span>
                        )}
                      </div>

                      {/* Footer: SHA-256 + Manage Locales */}
                      <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                        <AppTooltip content={isCopied ? 'Copied!' : 'Copy full SHA-256'}>
                          <button
                            type="button"
                            aria-label={`Copy SHA-256 for ${asset.keyPath}`}
                            onClick={() => void handleCopySha(asset)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-1.5 py-0.5 font-mono text-[11px] text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3 w-3 text-kpi-mint-text" strokeWidth={2} />
                                <span className="text-kpi-mint-text">Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" strokeWidth={1.75} />
                                <span>SHA-256: {formatShortSha256(asset.sha256)}</span>
                              </>
                            )}
                          </button>
                        </AppTooltip>

                        <PillButton
                          variant="secondary"
                          size="sm"
                          rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => onManageLocales(asset.id)}
                        >
                          Manage Locales
                        </PillButton>
                      </div>
                    </motion.article>
                  )
                })}
              </motion.div>
            ) : (
              <motion.div
                key="svg-list"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col divide-y divide-border-subtle"
                data-testid="svg-gallery-list"
              >
                {items.map((asset) => {
                  const { sanitized } = sanitizeSvgMarkup(asset.enUsSvg)
                  return (
                    <div
                      key={asset.id}
                      className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-12 w-16 shrink-0 items-center justify-center rounded-[10px] border border-border-subtle bg-surface-subtle p-1.5 text-text-primary [&>svg]:h-full [&>svg]:w-full"
                          dangerouslySetInnerHTML={{ __html: sanitized }}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[13px] font-bold text-text-primary">
                            {asset.keyPath}
                          </p>
                          <p className="font-mono text-[11px] text-text-muted">
                            .SVG • {asset.sizeKb ?? 14} KB • SHA-256:{' '}
                            {formatShortSha256(asset.sha256)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <StatusPill
                          status="published"
                          label={`${asset.localizedLocales.length + 1} localized`}
                        />
                        {asset.fallbackLocales.length > 0 && (
                          <StatusPill
                            status="fallback"
                            label={`${asset.fallbackLocales.length} fallback`}
                          />
                        )}
                        <PillButton
                          variant="secondary"
                          size="sm"
                          onClick={() => setZoomAsset(asset)}
                        >
                          Preview
                        </PillButton>
                        <PillButton
                          variant="secondary"
                          size="sm"
                          rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => onManageLocales(asset.id)}
                        >
                          Manage Locales
                        </PillButton>
                      </div>
                    </div>
                  )
                })}
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Bottom Safeguard Info Bar */}
        <div className="flex items-center gap-2.5 rounded-[14px] border border-border-subtle bg-surface-subtle px-4 py-3 text-[12.5px] text-text-secondary">
          <Info className="h-4 w-4 shrink-0 text-kpi-sky-text" strokeWidth={1.75} />
          <span>
            <strong className="font-semibold text-text-primary">
              Source-Edit Protection Active:
            </strong>{' '}
            Replacing the <span className="font-mono">en-US</span> base SVG never overwrites
            uploaded target-language SVG files.
          </span>
        </div>
      </section>

      <SvgPreviewModal
        asset={zoomAsset}
        previewLocale={previewLocale}
        onOpenChange={(open) => {
          if (!open) setZoomAsset(null)
        }}
        onManageLocales={onManageLocales}
      />
    </div>
  )
}
