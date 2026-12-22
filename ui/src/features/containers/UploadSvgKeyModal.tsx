import { useRef, useState, type ChangeEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton, RoundedModal } from '@/design-system/primitives'
import {
  computeClientSha256,
  sanitizeSvgMarkup,
  useUploadSvgAsset,
} from '@/features/containers/svgAssetsApi'

export interface UploadSvgKeyModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  envId: string
  containerId: string
  requiresHotfixReason: boolean
  environmentName: string
}

export function UploadSvgKeyModal({
  open,
  onOpenChange,
  projectId,
  envId,
  containerId,
  requiresHotfixReason,
  environmentName,
}: UploadSvgKeyModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const uploadMutation = useUploadSvgAsset()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [keyPath, setKeyPath] = useState('')
  const [title, setTitle] = useState('')
  const [fileName, setFileName] = useState('')
  const [fileSizeKb, setFileSizeKb] = useState(0)
  const [sanitizedSvg, setSanitizedSvg] = useState('')
  const [sha256, setSha256] = useState('')
  const [scriptsStripped, setScriptsStripped] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [shakeCount, setShakeCount] = useState(0)
  const [hotfixReason, setHotfixReason] = useState('')

  const resetState = () => {
    setKeyPath('')
    setTitle('')
    setFileName('')
    setFileSizeKb(0)
    setSanitizedSvg('')
    setSha256('')
    setScriptsStripped(0)
    setErrorMsg(null)
    setHotfixReason('')
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) resetState()
    onOpenChange(nextOpen)
  }

  const triggerError = (msg: string) => {
    setErrorMsg(msg)
    setSanitizedSvg('')
    setSha256('')
    setFileName('')
    setShakeCount((c) => c + 1)
  }

  const processFile = async (file: File) => {
    const lowerName = file.name.toLowerCase()
    const isSvgExt = lowerName.endsWith('.svg')
    const isBlockedMime =
      file.type.includes('png') ||
      file.type.includes('jpeg') ||
      file.type.includes('jpg') ||
      file.type.includes('pdf')

    if (!isSvgExt || isBlockedMime) {
      triggerError(
        `Rejected "${file.name}": Only .svg vector files are accepted. PNG, JPG, and PDF uploads are blocked.`,
      )
      return
    }

    const rawText = await file.text()
    const trimmed = rawText.trim()
    if (!/<svg[\s>]/i.test(trimmed)) {
      triggerError(
        `Rejected "${file.name}": File must contain a valid root <svg> element.`,
      )
      return
    }

    const { sanitized, scriptsStrippedCount } = sanitizeSvgMarkup(trimmed)
    if (!/<svg[\s>]/i.test(sanitized)) {
      triggerError(
        `Rejected "${file.name}": SVG markup could not be verified after DOMPurify sanitization.`,
      )
      return
    }

    const computedHash = await computeClientSha256(sanitized)
    setErrorMsg(null)
    setFileName(file.name)
    setFileSizeKb(Math.max(1, Math.round(file.size / 1024)))
    setSanitizedSvg(sanitized)
    setScriptsStripped(scriptsStrippedCount)
    setSha256(computedHash)
    if (!keyPath.trim()) {
      const derived = lowerName
        .replace(/\.svg$/, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
      setKeyPath(`diagram.custom.${derived || 'vector_asset'}`)
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      void processFile(file)
    }
    e.target.value = ''
  }

  const canSave =
    keyPath.trim().length >= 3 &&
    sanitizedSvg.length > 0 &&
    sha256.length > 0 &&
    (!requiresHotfixReason || hotfixReason.trim().length > 0) &&
    !uploadMutation.isPending

  const handleSubmit = async () => {
    if (!canSave) return
    try {
      const created = await uploadMutation.mutateAsync({
        projectId,
        envId,
        containerId,
        keyPath: keyPath.trim(),
        title: title.trim() || undefined,
        svgContent: sanitizedSvg,
        sha256,
        sizeKb: fileSizeKb,
        hotfixReason: requiresHotfixReason ? hotfixReason.trim() : undefined,
      })
      pushToast({
        title: `Uploaded ${created.keyPath}`,
        description: `Sanitized .svg saved with SHA-256 ${created.sha256.slice(0, 12)}.`,
        tone: 'success',
      })
      handleOpenChange(false)
    } catch (err) {
      pushToast({
        title: 'SVG upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload SVG asset.',
        tone: 'error',
      })
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={handleOpenChange}
      title="Upload SVG Key (en-US Base)"
      subtitle="Strict .svg vector policy: raster images (PNG/JPG) and PDFs are blocked; scripts are stripped via DOMPurify."
      icon={<FileCode2 className="h-5 w-5" strokeWidth={1.75} />}
      footer={
        <div className="flex w-full items-center justify-end gap-2.5">
          <PillButton
            variant="secondary"
            size="md"
            onClick={() => handleOpenChange(false)}
            disabled={uploadMutation.isPending}
          >
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            size="md"
            onClick={() => void handleSubmit()}
            disabled={!canSave}
            leftIcon={<Upload className="h-4 w-4" strokeWidth={1.75} />}
          >
            {uploadMutation.isPending ? 'Saving SVG...' : 'Save SVG Key'}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {requiresHotfixReason && (
          <div className="flex items-start gap-2.5 rounded-[14px] border border-primary/25 border-l-4 border-l-primary bg-brand-soft p-3 text-brand-soft-text">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
            <div className="text-[12.5px] leading-[1.45]">
              <p className="font-semibold">
                Active Production (<span className="font-mono">{environmentName}</span>)
              </p>
              <p className="mt-0.5 opacity-90">
                Uploading a new base SVG in Active Production requires a mandatory Hotfix Reason.
              </p>
            </div>
          </div>
        )}

        {/* File Dropzone */}
        <motion.div
          animate={
            shakeCount > 0 ? { x: [0, -8, 8, -6, 6, -3, 3, 0] } : { x: 0 }
          }
          transition={{ duration: 0.36 }}
          className="flex flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-border-strong bg-surface-subtle p-5 text-center"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            aria-label="Select .svg file"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-surface text-text-primary shadow-[var(--shadow-resting)]">
            <Upload className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <p className="text-[13px] font-semibold text-text-primary">
            {fileName ? fileName : 'Choose a .svg schematic or symbol'}
          </p>
          <p className="text-[12px] text-text-secondary">
            Only <span className="font-mono font-semibold">.svg</span> accepted • PNG, JPG, PDF
            blocked
          </p>
          <PillButton
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            Browse .svg File
          </PillButton>
        </motion.div>

        {/* Rejection Alert */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[14px] border border-primary/25 bg-brand-soft p-3 text-[12.5px] font-medium text-brand-soft-text"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Sanitization + SHA-256 Verification Preview */}
        {sanitizedSvg && (
          <div className="flex flex-col gap-3 rounded-[16px] border border-border-subtle bg-surface-subtle p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-kpi-mint-bg px-2.5 py-1 text-[12px] font-semibold text-kpi-mint-text">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                <span>
                  {`✓ Sanitized (${scriptsStripped} script${scriptsStripped === 1 ? '' : 's'} detected${scriptsStripped > 0 ? ', stripped' : ''})`}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11.5px] text-text-secondary">
                <ShieldCheck className="h-3.5 w-3.5 text-kpi-mint-text" strokeWidth={1.75} />
                SHA-256: {sha256.slice(0, 12)}...{sha256.slice(-4)}
              </span>
            </div>

            <div
              className="flex h-28 items-center justify-center rounded-[14px] border border-border-subtle bg-surface p-3 text-text-primary"
              dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
            />
          </div>
        )}

        {/* Key ID & Title */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="svg-key-path" className="text-[12.5px] font-semibold text-text-primary">
              SVG Key Identifier <span className="text-primary">*</span>
            </label>
            <input
              id="svg-key-path"
              type="text"
              value={keyPath}
              onChange={(e) => setKeyPath(e.target.value)}
              placeholder="diagram.wiring.brake_chopper"
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[12.5px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="svg-title" className="text-[12.5px] font-semibold text-text-primary">
              Diagram Title
            </label>
            <input
              id="svg-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Brake Chopper Wiring Schematic"
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>
        </div>

        {requiresHotfixReason && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="svg-hotfix-reason"
              className="text-[12.5px] font-semibold text-text-primary"
            >
              Production Hotfix Reason <span className="text-primary">*</span>
            </label>
            <input
              id="svg-hotfix-reason"
              type="text"
              value={hotfixReason}
              onChange={(e) => setHotfixReason(e.target.value)}
              placeholder="e.g., INC-5012: Update PE grounding diagram in prod-v2"
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>
        )}
      </div>
    </RoundedModal>
  )
}
