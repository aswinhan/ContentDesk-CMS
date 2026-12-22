import { useState, type PointerEvent } from 'react'
import * as Popover from '@radix-ui/react-popover'
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton, RoundedModal } from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  sanitizeSvgMarkup,
  type SvgAssetRecord,
} from '@/features/containers/svgAssetsApi'

export type CanvasBackdrop = 'light-grid' | 'dark-grid' | 'checkerboard'

const LOCALE_LABELS: Record<string, string> = {
  'de-DE': 'de-DE (German)',
  'fr-FR': 'fr-FR (French)',
  'ja-JP': 'ja-JP (Japanese)',
  'zh-CN': 'zh-CN (Chinese)',
  'es-ES': 'es-ES (Spanish)',
  'it-IT': 'it-IT (Italian)',
  'ko-KR': 'ko-KR (Korean)',
  'pt-BR': 'pt-BR (Portuguese)',
  'nl-NL': 'nl-NL (Dutch)',
  'sv-SE': 'sv-SE (Swedish)',
  'pl-PL': 'pl-PL (Polish)',
  'fi-FI': 'fi-FI (Finnish)',
}

function getBackdropStyle(backdrop: CanvasBackdrop) {
  if (backdrop === 'dark-grid') {
    return {
      backgroundColor: 'var(--color-chip-active-bg)',
      color: 'var(--color-chip-active-text)',
      backgroundImage:
        'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
      backgroundSize: '20px 20px',
    }
  }
  if (backdrop === 'checkerboard') {
    return {
      backgroundColor: 'var(--color-surface-subtle)',
      color: 'var(--color-text-primary)',
      backgroundImage:
        'linear-gradient(45deg, var(--color-border-subtle) 25%, transparent 25%), linear-gradient(-45deg, var(--color-border-subtle) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--color-border-subtle) 75%), linear-gradient(-45deg, transparent 75%, var(--color-border-subtle) 75%)',
      backgroundSize: '16px 16px',
      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
    }
  }
  return {
    backgroundColor: 'var(--color-surface)',
    color: 'var(--color-text-primary)',
    backgroundImage:
      'linear-gradient(to right, var(--color-border-subtle) 1px, transparent 1px), linear-gradient(to bottom, var(--color-border-subtle) 1px, transparent 1px)',
    backgroundSize: '20px 20px',
  }
}

function downloadSvgBlob(filename: string, content: string) {
  if (typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const blob = new Blob([content], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }
}

export interface SvgComparisonModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  asset: SvgAssetRecord
  targetLocales: string[]
  initialCompareLocale?: string
  uploadedBy?: string
  onReplaceLocaleSvg: (locale: string) => void
}

export function SvgComparisonModal({
  open,
  onOpenChange,
  asset,
  targetLocales,
  initialCompareLocale = 'de-DE',
  uploadedBy = 'Fyodor Dostoevsky',
  onReplaceLocaleSvg,
}: SvgComparisonModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)

  const [viewMode, setViewMode] = useState<'side-by-side' | 'single'>('side-by-side')
  const [zoomPct, setZoomPct] = useState(100)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number } | null>(null)
  const [backdrop, setBackdrop] = useState<CanvasBackdrop>('light-grid')
  const [compareLocale, setCompareLocale] = useState(initialCompareLocale)
  const [copiedSha, setCopiedSha] = useState(false)

  const { sanitized: enUsSanitized, scriptsStrippedCount: enUsScripts } = sanitizeSvgMarkup(
    asset.enUsSvg,
  )
  const hasCustomTarget = Boolean(asset.localeSvgs?.[compareLocale])
  const targetRaw = asset.localeSvgs?.[compareLocale] ?? asset.enUsSvg
  const { sanitized: targetSanitized } = sanitizeSvgMarkup(targetRaw)

  const handleZoomOut = () => setZoomPct((z) => Math.max(50, z - 25))
  const handleZoomIn = () => setZoomPct((z) => Math.min(300, z + 25))
  const handleFit = () => {
    setZoomPct(100)
    setPan({ x: 0, y: 0 })
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (zoomPct <= 100) return
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y })
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragOrigin) return
    setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y })
  }

  const handlePointerUp = () => setDragOrigin(null)

  const handleCopySha = async () => {
    try {
      await navigator.clipboard?.writeText(asset.sha256)
    } catch {
      // Ignore clipboard errors in headless tests
    }
    setCopiedSha(true)
    pushToast({
      title: 'SHA-256 copied',
      description: `${asset.keyPath} checksum copied to clipboard.`,
      tone: 'success',
    })
    window.setTimeout(() => setCopiedSha(false), 1500)
  }

  const handleDownloadBoth = () => {
    downloadSvgBlob(`${asset.keyPath}.en-US.svg`, enUsSanitized)
    downloadSvgBlob(`${asset.keyPath}.${compareLocale}.svg`, targetSanitized)
    pushToast({
      title: 'Downloaded both .svg files',
      description: `Saved en-US and ${compareLocale} sanitized vector files.`,
      tone: 'success',
    })
  }

  const backdropStyle = getBackdropStyle(backdrop)
  const shortSha =
    asset.sha256.length > 12 ? `${asset.sha256.slice(0, 6)}...${asset.sha256.slice(-4)}` : asset.sha256

  return (
    <RoundedModal
      open={open}
      onOpenChange={onOpenChange}
      title={asset.keyPath}
      subtitle="Inline SVG Visual Preview & Comparison"
      icon={<FileCode2 className="h-5 w-5" strokeWidth={1.75} />}
      maxWidthClass="md:max-w-[860px]"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-[12px] text-text-secondary">
            Uploaded by <strong className="font-semibold text-text-primary">{uploadedBy}</strong> •{' '}
            Sanitized ({enUsScripts} scripts detected)
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <PillButton
              variant="secondary"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={handleDownloadBoth}
            >
              Download Both (.svg)
            </PillButton>
            <PillButton
              variant="secondary"
              size="sm"
              leftIcon={<Upload className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => onReplaceLocaleSvg(compareLocale)}
            >
              Replace {compareLocale} SVG
            </PillButton>
            <PillButton variant="primary" size="sm" onClick={() => onOpenChange(false)}>
              Done
            </PillButton>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Header Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-kpi-mint-bg px-3 py-1 text-[11.5px] font-semibold text-kpi-mint-text">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
            Strict .SVG Sanitized
          </span>
          <button
            type="button"
            onClick={() => void handleCopySha()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface-subtle px-3 py-1 font-mono text-[11.5px] text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
          >
            {copiedSha ? (
              <>
                <Check className="h-3.5 w-3.5 text-kpi-mint-text" />
                <span className="text-kpi-mint-text">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>SHA-256: {shortSha}</span>
              </>
            )}
          </button>
        </div>

        {/* Comparison Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border border-border-subtle bg-surface-subtle p-2.5">
          {/* Segmented View Toggle */}
          <div
            role="group"
            aria-label="Comparison view mode"
            className="inline-flex h-8 items-center rounded-full border border-border-subtle bg-surface p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'side-by-side'}
              onClick={() => setViewMode('side-by-side')}
              className={cn(
                'h-7 cursor-pointer rounded-full px-3 text-[12px] font-semibold transition-colors',
                viewMode === 'side-by-side'
                  ? 'bg-chip-active-bg text-chip-active-text'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              Side-by-Side Compare
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'single'}
              onClick={() => setViewMode('single')}
              className={cn(
                'h-7 cursor-pointer rounded-full px-3 text-[12px] font-semibold transition-colors',
                viewMode === 'single'
                  ? 'bg-chip-active-bg text-chip-active-text'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              Single View
            </button>
          </div>

          {/* Zoom Controls (50% - 300%) */}
          <div className="inline-flex h-8 items-center gap-1 rounded-full border border-border-subtle bg-surface px-1.5">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={handleZoomOut}
              disabled={zoomPct <= 50}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover hover:text-text-primary disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span
              data-testid="svg-zoom-pct"
              className="tabular-nums min-w-[44px] text-center font-mono text-[12px] font-semibold text-text-primary"
            >
              {zoomPct}%
            </span>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={handleZoomIn}
              disabled={zoomPct >= 300}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover hover:text-text-primary disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFit}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11.5px] font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Fit</span>
            </button>
          </div>

          {/* Backdrop Toggle */}
          <div
            role="group"
            aria-label="Canvas backdrop"
            className="inline-flex h-8 items-center rounded-full border border-border-subtle bg-surface p-0.5"
          >
            {(
              [
                { id: 'light-grid', label: 'Light Grid' },
                { id: 'dark-grid', label: 'Dark Grid' },
                { id: 'checkerboard', label: 'Checkerboard' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={backdrop === opt.id}
                onClick={() => setBackdrop(opt.id)}
                className={cn(
                  'h-7 cursor-pointer rounded-full px-2.5 text-[11.5px] font-semibold transition-colors',
                  backdrop === opt.id
                    ? 'bg-chip-active-bg text-chip-active-text'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Compare With Target Locale Dropdown */}
          <Popover.Root>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label="Compare with target locale"
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 text-[12px] font-semibold text-text-primary hover:bg-surface-hover"
              >
                <span>
                  Compare with:{' '}
                  <span className="font-mono text-primary">
                    {LOCALE_LABELS[compareLocale] ?? compareLocale}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                sideOffset={6}
                className="z-50 w-56 rounded-[16px] border border-border-subtle bg-surface-elevated p-1.5 shadow-[var(--shadow-floating)]"
              >
                <div className="max-h-60 overflow-y-auto">
                  {targetLocales.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setCompareLocale(loc)}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-1.5 text-[12px] transition-colors hover:bg-surface-hover',
                        compareLocale === loc
                          ? 'font-semibold text-primary'
                          : 'text-text-secondary',
                      )}
                    >
                      <span>{LOCALE_LABELS[loc] ?? loc}</span>
                      {compareLocale === loc && <Check className="h-3.5 w-3.5" />}
                    </button>
                  ))}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>

        {/* Vector Preview Stage */}
        <div
          className={cn(
            'grid gap-4',
            viewMode === 'side-by-side' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1',
          )}
        >
          {/* en-US Base Well (shown in Side-by-Side) */}
          {viewMode === 'side-by-side' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-[12px] font-bold text-text-primary">
                  en-US (Mandatory Base)
                </span>
                <span className="rounded-full bg-kpi-sky-bg px-2.5 py-0.5 text-[11px] font-semibold text-kpi-sky-text">
                  Source Reference
                </span>
              </div>
              <div
                data-testid="preview-well-enus"
                data-backdrop={backdrop}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className={cn(
                  'relative flex h-60 items-center justify-center overflow-hidden rounded-[16px] border border-border-subtle p-4 transition-colors duration-200',
                  zoomPct > 100 && 'cursor-grab active:cursor-grabbing',
                )}
                style={backdropStyle}
              >
                <motion.div
                  animate={{ scale: zoomPct / 100, x: pan.x, y: pan.y }}
                  transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                  className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: enUsSanitized }}
                />
              </div>
            </div>
          )}

          {/* Target Locale Well */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-[12px] font-bold text-text-primary">
                {LOCALE_LABELS[compareLocale] ?? compareLocale}
              </span>
              {hasCustomTarget ? (
                <span className="rounded-full bg-kpi-mint-bg px-2.5 py-0.5 text-[11px] font-semibold text-kpi-mint-text">
                  Localized .SVG
                </span>
              ) : (
                <span className="rounded-full bg-surface-hover px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                  en-US Fallback Active
                </span>
              )}
            </div>
            <div
              data-testid="preview-well-target"
              data-backdrop={backdrop}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className={cn(
                'relative flex h-60 items-center justify-center overflow-hidden rounded-[16px] border border-border-subtle p-4 transition-colors duration-200',
                zoomPct > 100 && 'cursor-grab active:cursor-grabbing',
              )}
              style={backdropStyle}
            >
              <motion.div
                animate={{ scale: zoomPct / 100, x: pan.x, y: pan.y }}
                transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: targetSanitized }}
              />
            </div>

            {!hasCustomTarget && (
              <p className="rounded-[12px] bg-surface-subtle px-3 py-2 text-[12px] text-text-secondary">
                No custom <span className="font-mono font-semibold">{compareLocale}</span> SVG
                uploaded yet. Consumers automatically receive the sanitized{' '}
                <span className="font-mono font-semibold">en-US</span> base schematic.
              </p>
            )}
          </div>
        </div>
      </div>
    </RoundedModal>
  )
}
