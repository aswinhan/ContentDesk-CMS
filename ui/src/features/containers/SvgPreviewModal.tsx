import { ArrowRight, Check, Copy, FileCode2 } from 'lucide-react'
import { useState } from 'react'
import { PillButton, RoundedModal, StatusPill } from '@/design-system/primitives'
import {
  formatShortSha256,
  sanitizeSvgMarkup,
  type SvgAssetRecord,
} from '@/features/containers/svgAssetsApi'

export interface SvgPreviewModalProps {
  asset: SvgAssetRecord | null
  previewLocale: string
  onOpenChange: (open: boolean) => void
  onManageLocales: (assetId: string) => void
}

export function SvgPreviewModal({
  asset,
  previewLocale,
  onOpenChange,
  onManageLocales,
}: SvgPreviewModalProps) {
  const [copied, setCopied] = useState(false)

  if (!asset) {
    return (
      <RoundedModal open={false} onOpenChange={onOpenChange} title="SVG Preview">
        <div />
      </RoundedModal>
    )
  }

  const hasLocalizedVariant =
    previewLocale === 'en-US' || Boolean(asset.localeSvgs?.[previewLocale])
  const rawSvg =
    previewLocale !== 'en-US' && asset.localeSvgs?.[previewLocale]
      ? asset.localeSvgs[previewLocale]!
      : asset.enUsSvg
  const { sanitized } = sanitizeSvgMarkup(rawSvg)

  const handleCopySha = async () => {
    try {
      await navigator.clipboard?.writeText(asset.sha256)
    } catch {
      // Ignore clipboard permission errors in headless tests
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <RoundedModal
      open={Boolean(asset)}
      onOpenChange={onOpenChange}
      title={asset.keyPath}
      subtitle={asset.title ?? 'Localized Vector Schematic (SVG Only)'}
      icon={<FileCode2 className="h-5 w-5" strokeWidth={1.75} />}
      maxWidthClass="md:max-w-[680px]"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void handleCopySha()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface-subtle px-3 py-1.5 font-mono text-[12px] text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-kpi-mint-text" strokeWidth={2} />
                <span className="text-kpi-mint-text">Copied SHA-256!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>SHA-256: {formatShortSha256(asset.sha256)}</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <PillButton variant="secondary" size="md" onClick={() => onOpenChange(false)}>
              Close
            </PillButton>
            <PillButton
              variant="primary"
              size="md"
              rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => {
                onOpenChange(false)
                onManageLocales(asset.id)
              }}
            >
              Manage Locales
            </PillButton>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-surface-subtle px-2.5 py-1 font-mono text-[11.5px] font-semibold text-text-primary">
              .SVG • {asset.sizeKb ?? 14} KB
            </span>
            {hasLocalizedVariant ? (
              <StatusPill
                status="published"
                label={previewLocale === 'en-US' ? 'en-US Base' : `${previewLocale} Localized`}
              />
            ) : (
              <StatusPill status="fallback" label={`${previewLocale} → en-US Fallback`} />
            )}
          </div>
          <span className="tabular-nums text-[12px] text-text-muted">
            Updated {asset.updatedAt}
          </span>
        </div>

        {/* Engineering Grid Preview Well */}
        <div
          className="flex h-64 items-center justify-center rounded-[16px] border border-border-subtle p-6 text-text-primary"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--color-border-subtle) 1px, transparent 1px), linear-gradient(to bottom, var(--color-border-subtle) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
            backgroundColor: 'var(--color-surface-subtle)',
          }}
          dangerouslySetInnerHTML={{ __html: sanitized }}
        />

        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill status="published" label="en-US" />
          {asset.localizedLocales.map((loc) => (
            <StatusPill key={loc} status="published" label={loc} />
          ))}
          {asset.fallbackLocales.length > 0 && (
            <span className="inline-flex h-6 items-center rounded-full border border-dashed border-border-strong bg-surface-subtle px-2.5 font-mono text-[11px] font-medium text-text-secondary">
              +{asset.fallbackLocales.length} en-US fallback
            </span>
          )}
        </div>
      </div>
    </RoundedModal>
  )
}
