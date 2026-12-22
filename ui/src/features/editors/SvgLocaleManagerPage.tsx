import { useEffect, useRef, useState, type DragEvent } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileCode2,
  Info,
  Lock,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import {
  RequireScope,
  useIsActiveProduction,
  usePermissions,
} from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import {
  LiveHotfixBanner,
  PillButton,
  SkeletonShimmer,
  StatusPill,
} from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  computeClientSha256,
  sanitizeSvgMarkup,
} from '@/features/containers/svgAssetsApi'
import { SvgComparisonModal } from '@/features/editors/SvgComparisonModal'
import {
  useReplaceBaseSvg,
  useSvgDetail,
  useUploadLocaleSvg,
} from '@/features/editors/svgEditorApi'
import { mockEnvironments } from '@/mocks/db'

function SvgLocaleManagerInner({
  projectId,
  envId,
  containerId,
  keyId,
}: {
  projectId: string
  envId: string
  containerId: string
  keyId: string
}) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const pushToast = useUiShellStore((s) => s.pushToast)

  const env = mockEnvironments.find((e) => e.id === envId) ?? mockEnvironments[0]!
  const stageEnv =
    mockEnvironments.find(
      (e) => e.projectId === projectId && e.name.toLowerCase() === 'stage',
    ) ?? mockEnvironments.find((e) => e.projectId === projectId && !e.isActiveProduction)
  const isActiveProd = Boolean(env?.isActiveProduction)
  const { canHotfix } = useIsActiveProduction(isActiveProd)

  const detailQuery = useSvgDetail(projectId, envId, containerId, keyId)
  const replaceBaseMutation = useReplaceBaseSvg()
  const uploadLocaleMutation = useUploadLocaleSvg()

  const asset = detailQuery.data?.asset
  const targetLocales = detailQuery.data?.targetLocales ?? []
  const localeMeta = detailQuery.data?.localeMeta ?? {}

  const [descriptionDraft, setDescriptionDraft] = useState<string | null>(null)
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null)
  const [rejectedTarget, setRejectedTarget] = useState<string | null>(null)
  const [rejectionMessage, setRejectionMessage] = useState<string | null>(null)
  const [comparisonOpen, setComparisonOpen] = useState(searchParams.get('preview') === '1')
  const [compareLocale, setCompareLocale] = useState('de-DE')

  const baseFileInputRef = useRef<HTMLInputElement | null>(null)
  const localeFileInputRef = useRef<HTMLInputElement | null>(null)
  const pendingUploadLocaleRef = useRef<string>('de-DE')

  const description = descriptionDraft ?? asset?.title ?? ''

  const backHref = `/projects/${projectId}/envs/${envId}/containers/${containerId}?tab=svg`

  const validateAndProcessSvg = async (file: File, targetKey: string) => {
    const lowerName = file.name.toLowerCase()
    const isBlocked =
      !lowerName.endsWith('.svg') ||
      file.type.includes('png') ||
      file.type.includes('jpeg') ||
      file.type.includes('jpg') ||
      file.type.includes('pdf')

    if (isBlocked) {
      const msg = `Rejected "${file.name}": Only .svg files are allowed. Raster images & PDFs are blocked.`
      setRejectedTarget(targetKey)
      setRejectionMessage(msg)
      pushToast({
        title: 'Invalid file format (.SVG Only)',
        description: msg,
        tone: 'error',
      })
      window.setTimeout(() => setRejectedTarget(null), 500)
      return null
    }

    const rawText = await file.text()
    if (!/<svg[\s>]/i.test(rawText)) {
      const msg = `Rejected "${file.name}": Missing root <svg> element.`
      setRejectedTarget(targetKey)
      setRejectionMessage(msg)
      pushToast({
        title: 'Invalid SVG markup',
        description: msg,
        tone: 'error',
      })
      return null
    }

    const { sanitized } = sanitizeSvgMarkup(rawText)
    const sha256 = await computeClientSha256(sanitized)
    const sizeKb = Math.max(1, Number((file.size / 1024).toFixed(1)))
    setRejectionMessage(null)
    return { sanitized, sha256, sizeKb }
  }

  const handleBaseSvgFile = async (file: File) => {
    const parsed = await validateAndProcessSvg(file, 'en-US')
    if (!parsed) return
    try {
      await replaceBaseMutation.mutateAsync({
        projectId,
        envId,
        containerId,
        keyId,
        title: description,
        svgContent: parsed.sanitized,
        sha256: parsed.sha256,
        sizeKb: parsed.sizeKb,
      })
      pushToast({
        title: 'Replaced en-US base SVG',
        description: 'Localized target SVGs remain protected and untouched.',
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Replace failed',
        description: err instanceof Error ? err.message : 'Unable to replace en-US SVG.',
        tone: 'error',
      })
    }
  }

  const handleLocaleSvgFile = async (locale: string, file: File) => {
    const parsed = await validateAndProcessSvg(file, locale)
    if (!parsed) return
    try {
      await uploadLocaleMutation.mutateAsync({
        projectId,
        envId,
        containerId,
        keyId,
        locale,
        svgContent: parsed.sanitized,
        sha256: parsed.sha256,
        sizeKb: parsed.sizeKb,
      })
      pushToast({
        title: `Uploaded ${locale} .svg`,
        description: `Sanitized vector asset saved (${parsed.sizeKb} KB).`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Upload failed',
        description: err instanceof Error ? err.message : `Unable to upload ${locale} SVG.`,
        tone: 'error',
      })
    }
  }

  const handleDropOnLocale = (locale: string, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragOverTarget(null)
    const file = e.dataTransfer?.files?.[0]
    if (file) {
      void handleLocaleSvgFile(locale, file)
    }
  }

  if (detailQuery.isLoading || !asset) {
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" aria-busy="true">
        <SkeletonShimmer className="h-[460px] rounded-[20px] lg:col-span-5" />
        <SkeletonShimmer className="h-[460px] rounded-[20px] lg:col-span-7" />
      </div>
    )
  }

  const { sanitized: enUsSanitized } = sanitizeSvgMarkup(asset.enUsSvg)

  return (
    <div className="flex flex-col gap-5 pb-12">
      {isActiveProd && canHotfix && (
        <LiveHotfixBanner
          detailed
          environmentName={env.name}
          onSwitchToStage={
            stageEnv
              ? () => {
                  setActiveScope(projectId, stageEnv.id)
                  navigate(
                    `/projects/${projectId}/envs/${stageEnv.id}/containers/${containerId}/svgs/${keyId}`,
                  )
                }
              : undefined
          }
        />
      )}

      {/* Header */}
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <PillButton
            variant="secondary"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />}
            onClick={() => navigate(backHref)}
          >
            Back to SVG Gallery
          </PillButton>
          <span className="font-mono text-[14px] font-bold text-text-primary">
            {asset.keyPath}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <PillButton
            variant="primary"
            size="md"
            leftIcon={<Eye className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => setComparisonOpen(true)}
          >
            Inline Visual Preview & Compare
          </PillButton>
        </div>
      </header>

      {rejectionMessage && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-[14px] border border-primary/25 bg-brand-soft px-4 py-3 text-[13px] font-medium text-brand-soft-text"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
          <span>{rejectionMessage}</span>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={baseFileInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        aria-label="Replace en-US SVG file"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleBaseSvgFile(f)
          e.target.value = ''
        }}
        className="hidden"
      />
      <input
        ref={localeFileInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        aria-label="Upload localized SVG file"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleLocaleSvgFile(pendingUploadLocaleRef.current, f)
          e.target.value = ''
        }}
        className="hidden"
      />

      {/* Two-Column 20px Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT CARD: Key Metadata & Mandatory Base en-US (.svg) */}
        <section className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)] lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-text-primary">
              SVG Asset Metadata & Base
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-1 text-[11px] font-semibold text-kpi-mint-text">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
              .SVG Only
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-text-secondary">Key ID</span>
            <div className="rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 py-2.5 font-mono text-[13px] font-bold text-text-primary">
              {asset.keyPath}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="svg-description-editor"
              className="text-[12px] font-semibold text-text-secondary"
            >
              Description
            </label>
            <div className="flex gap-2">
              <input
                id="svg-description-editor"
                type="text"
                value={description}
                onChange={(e) => setDescriptionDraft(e.target.value)}
                className="h-10 flex-1 rounded-[12px] border border-border-subtle bg-surface-subtle px-3.5 text-[13px] text-text-primary focus:border-border-strong focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
              <PillButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  void replaceBaseMutation.mutateAsync({
                    projectId,
                    envId,
                    containerId,
                    keyId,
                    title: description,
                  })
                }
              >
                Save
              </PillButton>
            </div>
          </div>

          {/* Mandatory Base en-US (.svg) */}
          <div className="flex flex-col gap-3 rounded-[16px] border border-border-subtle bg-surface-subtle p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[12.5px] font-bold text-text-primary">
                en-US (.svg) • Mandatory Base
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 py-0.5 text-[11px] font-semibold text-kpi-mint-text">
                <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                Localized target SVGs protected from overwrite
              </span>
            </div>

            <div
              data-testid="base-enus-svg-preview"
              className="flex h-40 items-center justify-center rounded-[14px] border border-border-subtle bg-surface p-4 text-text-primary [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: enUsSanitized }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="tabular-nums font-mono text-[11.5px] text-text-muted">
                {asset.sizeKb ?? 14} KB • SHA-256: {asset.sha256.slice(0, 8)}...
              </span>
              <PillButton
                variant="secondary"
                size="sm"
                leftIcon={<Upload className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => baseFileInputRef.current?.click()}
                disabled={replaceBaseMutation.isPending}
              >
                {replaceBaseMutation.isPending ? 'Replacing...' : 'Replace en-US SVG'}
              </PillButton>
            </div>
          </div>
        </section>

        {/* RIGHT CARD: Manual Per-Locale SVG Dropzones */}
        <section className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-[22px] shadow-[var(--shadow-resting)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-text-primary">
                Localized Target SVGs ({targetLocales.length} Locales)
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-text-secondary">
                <Info className="h-3.5 w-3.5 text-kpi-sky-text" strokeWidth={1.75} />
                <span>Manual SVG upload only • AI translation disabled for images</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {targetLocales.map((locale) => {
              const svgMarkup = asset.localeSvgs?.[locale]
              const isUploaded = Boolean(svgMarkup)
              const meta = localeMeta[locale]
              const isDragOver = dragOverTarget === locale
              const isRejected = rejectedTarget === locale
              const { sanitized } = svgMarkup
                ? sanitizeSvgMarkup(svgMarkup)
                : { sanitized: '' }

              return (
                <motion.div
                  key={locale}
                  data-testid={`locale-dropzone-${locale}`}
                  animate={
                    isRejected
                      ? { x: [0, -8, 8, -5, 5, 0] }
                      : isDragOver
                        ? { scale: 1.01 }
                        : { scale: 1, x: 0 }
                  }
                  transition={{ duration: 0.22 }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragOverTarget(locale)
                  }}
                  onDragLeave={() => setDragOverTarget(null)}
                  onDrop={(e) => handleDropOnLocale(locale, e)}
                  className={cn(
                    'flex flex-col justify-between gap-3 rounded-[16px] border p-3.5 transition-colors',
                    isDragOver
                      ? 'border-dashed border-primary bg-brand-soft/30'
                      : isUploaded
                        ? 'border-border-subtle bg-surface'
                        : 'border-dashed border-border-strong bg-surface-subtle/60',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12.5px] font-bold text-text-primary">
                      {locale}
                    </span>
                    {isUploaded ? (
                      <StatusPill
                        status="published"
                        label={`Uploaded ${meta?.sizeKb ?? 14.2} KB`}
                      />
                    ) : (
                      <StatusPill status="fallback" label="en-US Fallback Active" />
                    )}
                  </div>

                  {isUploaded ? (
                    <div
                      className="flex h-24 items-center justify-center rounded-[12px] border border-border-subtle bg-surface-subtle p-2 text-text-primary [&>svg]:h-full [&>svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: sanitized }}
                    />
                  ) : (
                    <div className="flex h-24 flex-col items-center justify-center gap-1 rounded-[12px] border border-dashed border-border-subtle bg-surface/60 px-3 text-center">
                      <FileCode2 className="h-4 w-4 text-text-muted" strokeWidth={1.75} />
                      <span className="text-[11.5px] font-medium text-text-secondary">
                        en-US Fallback Active • Drag & drop .svg only
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <PillButton
                      variant="secondary"
                      size="sm"
                      leftIcon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      onClick={() => {
                        setCompareLocale(locale)
                        setComparisonOpen(true)
                      }}
                    >
                      Compare
                    </PillButton>
                    <PillButton
                      variant="secondary"
                      size="sm"
                      leftIcon={<Upload className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      onClick={() => {
                        pendingUploadLocaleRef.current = locale
                        localeFileInputRef.current?.click()
                      }}
                    >
                      {isUploaded ? 'Replace .svg' : 'Upload .svg'}
                    </PillButton>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </section>
      </div>

      <SvgComparisonModal
        open={comparisonOpen}
        onOpenChange={setComparisonOpen}
        asset={asset}
        targetLocales={targetLocales}
        initialCompareLocale={compareLocale}
        onReplaceLocaleSvg={(loc) => {
          pendingUploadLocaleRef.current = loc
          localeFileInputRef.current?.click()
        }}
      />
    </div>
  )
}

export function SvgLocaleManagerPage() {
  const {
    projectId: paramProjectId,
    envId: paramEnvId,
    containerId: paramContainerId,
    keyId: paramKeyId,
  } = useParams<{
    projectId?: string
    envId?: string
    containerId?: string
    keyId?: string
  }>()
  const [searchParams] = useSearchParams()

  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const activeEnvironmentId = useUiShellStore((s) => s.activeEnvironmentId)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const { hasEnvironmentAccess } = usePermissions()
  const navigate = useNavigate()

  const projectId = paramProjectId ?? activeProjectId
  const envId = paramEnvId ?? activeEnvironmentId
  const containerId = paramContainerId ?? 'ctr-motor-wiring'
  const keyId = paramKeyId ?? searchParams.get('key') ?? 'svg-wiring-3phase'

  useEffect(() => {
    if (
      paramProjectId &&
      paramEnvId &&
      hasEnvironmentAccess(paramProjectId, paramEnvId) &&
      (paramProjectId !== activeProjectId || paramEnvId !== activeEnvironmentId)
    ) {
      setActiveScope(paramProjectId, paramEnvId)
    }
  }, [
    paramProjectId,
    paramEnvId,
    activeProjectId,
    activeEnvironmentId,
    hasEnvironmentAccess,
    setActiveScope,
  ])

  return (
    <RequireScope
      projectId={projectId}
      environmentId={envId}
      fallback={
        <div className="rounded-[20px] border border-border-subtle bg-surface p-8 text-center">
          <Lock className="mx-auto mb-3 h-7 w-7 text-text-muted" strokeWidth={1.75} />
          <h2 className="text-[18px] font-semibold text-text-primary">
            Environment Outside Your RBAC Scope
          </h2>
          <div className="mt-4">
            <PillButton variant="primary" size="md" onClick={() => navigate('/')}>
              Back to Dashboard
            </PillButton>
          </div>
        </div>
      }
    >
      <SvgLocaleManagerInner
        projectId={projectId}
        envId={envId}
        containerId={containerId}
        keyId={keyId}
      />
    </RequireScope>
  )
}
