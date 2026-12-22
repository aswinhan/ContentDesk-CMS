import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  FolderArchive,
  Globe,
  Lock,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import {
  RequireScope,
  useIsActiveProduction,
  usePermissions,
} from '@/core/auth/AuthProvider'
import { useAsyncJobTracker } from '@/core/jobs/useAsyncJobTracker'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import {
  LiveHotfixBanner,
  PastelKpiCard,
  PillButton,
  SkeletonShimmer,
  SlidingTabs,
  StatusPill,
} from '@/design-system/primitives'
import { BatchAiConfiguratorModal } from '@/features/containers/BatchAiConfiguratorModal'
import { SoftDeleteKeyModal } from '@/features/containers/SoftDeleteKeyModal'
import { StaticTextTableCard } from '@/features/containers/StaticTextTableCard'
import { SvgGalleryTab } from '@/features/containers/SvgGalleryTab'
import { UploadSvgKeyModal } from '@/features/containers/UploadSvgKeyModal'
import {
  useContainerWorkspace,
  useExportStaticTextXlsx,
  useStaticTextKeys,
  type StaticTextKeyRecord,
} from '@/features/containers/staticTextApi'
import { useExportSvgZip } from '@/features/containers/svgAssetsApi'
import { mockEnvironments } from '@/mocks/db'

function triggerMockXlsxDownload(filename: string, rows: StaticTextKeyRecord[]) {
  const header = 'KeyPath,en-US (Source),de-DE,fr-FR,ja-JP,zh-CN,es-ES\n'
  const body = rows
    .map((r) => {
      const cols = [
        r.keyPath,
        `"${r.enUsValue.replaceAll('"', '""')}"`,
        `"${(r.translations['de-DE']?.value ?? '').replaceAll('"', '""')}"`,
        `"${(r.translations['fr-FR']?.value ?? '').replaceAll('"', '""')}"`,
        `"${(r.translations['ja-JP']?.value ?? '').replaceAll('"', '""')}"`,
        `"${(r.translations['zh-CN']?.value ?? '').replaceAll('"', '""')}"`,
        `"${(r.translations['es-ES']?.value ?? '').replaceAll('"', '""')}"`,
      ]
      return cols.join(',')
    })
    .join('\n')

  if (typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const blob = new Blob([header + body], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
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

function ContainerWorkspaceContent({
  projectId,
  envId,
  containerId,
  defaultTab = 'text',
}: {
  projectId: string
  envId: string
  containerId: string
  defaultTab?: 'text' | 'svg'
}) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { hasPermission } = usePermissions()
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const pushToast = useUiShellStore((s) => s.pushToast)

  const tabParam = searchParams.get('tab')
  const activeTab = tabParam === 'svg' || (!tabParam && defaultTab === 'svg') ? 'svg' : 'text'

  const env = mockEnvironments.find((e) => e.id === envId) ?? mockEnvironments[0]!
  const stageEnv =
    mockEnvironments.find(
      (e) => e.projectId === projectId && e.name.toLowerCase() === 'stage',
    ) ?? mockEnvironments.find((e) => e.projectId === projectId && !e.isActiveProduction)

  const isActiveProd = Boolean(env?.isActiveProduction)
  const { canHotfix, requiresHotfixReason } = useIsActiveProduction(isActiveProd)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [localeFilter, setLocaleFilter] = useState('all')

  const [batchAiOpen, setBatchAiOpen] = useState(false)
  const [batchAiKeyIds, setBatchAiKeyIds] = useState<string[]>([])
  const [softDeleteTargets, setSoftDeleteTargets] = useState<StaticTextKeyRecord[]>([])
  const [uploadSvgOpen, setUploadSvgOpen] = useState(false)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)

  useAsyncJobTracker(activeJobId)

  const workspaceQuery = useContainerWorkspace(projectId, envId, containerId)
  const staticTextQuery = useStaticTextKeys(projectId, envId, containerId, {
    search,
    status: statusFilter,
    locale: localeFilter,
  })
  const exportMutation = useExportStaticTextXlsx()
  const exportZipMutation = useExportSvgZip()

  const workspace = workspaceQuery.data
  const container = workspace?.container
  const summary = workspace?.summary
  const items = staticTextQuery.data?.items ?? []

  const canEdit = hasPermission('content.edit') || hasPermission('container.manage')
  const canDelete = hasPermission('content.delete') || hasPermission('container.manage')

  const handleTabChange = (nextTab: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('tab', nextTab)
        return next
      },
      { replace: true },
    )
  }

  const handleDownloadSample = () => {
    const slug = container?.slug ?? containerId
    triggerMockXlsxDownload(`${slug}-sample-template.xlsx`, items.slice(0, 3))
    pushToast({
      title: 'Sample .xlsx downloaded',
      description: 'Includes en-US source column and blank target columns ready for Excel Import.',
      tone: 'success',
    })
  }

  const handleExportXlsx = async (keyIds?: string[]) => {
    try {
      const res = await exportMutation.mutateAsync({
        projectId,
        envId,
        containerId,
        keyIds,
        locale: localeFilter === 'all' ? undefined : localeFilter,
      })
      const rowsToExport =
        keyIds && keyIds.length > 0 ? items.filter((i) => keyIds.includes(i.id)) : items
      triggerMockXlsxDownload(res.filename, rowsToExport)
      pushToast({
        title: `Exported ${res.filename}`,
        description: `${res.rowCount} StaticText rows exported (missing targets left blank by default).`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Unable to export StaticText keys.',
        tone: 'error',
      })
    }
  }

  const handleExportSvgZip = async () => {
    try {
      const res = await exportZipMutation.mutateAsync({
        projectId,
        envId,
        containerId,
      })
      if (typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = new Blob([`Mock SVG ZIP archive for ${res.filename}`], {
          type: 'application/zip',
        })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = res.filename
        document.body.appendChild(link)
        link.click()
        link.remove()
        URL.revokeObjectURL(url)
      }
      pushToast({
        title: `Exported ${res.filename}`,
        description: `${res.fileCount} localized .svg schematics packaged with en-US fallbacks.`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'SVG export failed',
        description: err instanceof Error ? err.message : 'Unable to export SVG .zip archive.',
        tone: 'error',
      })
    }
  }

  const subtitleText =
    container?.slug === 'drive-sizing-wizard'
      ? `Motor torque, λ & π formula inputs, and step labels • ${summary?.targetLocales.length ?? 12} target locales • en-US mandatory base`
      : `${container?.description ?? 'Localized StaticText keys & formula inputs'} • ${summary?.targetLocales.length ?? 12} target locales • en-US mandatory base`

  return (
    <div className="flex flex-col gap-5 pb-20">
      {/* Pinned Live Production Hotfix Banner */}
      {isActiveProd && canHotfix && (
        <LiveHotfixBanner
          detailed
          environmentName={env.name}
          onSwitchToStage={
            stageEnv
              ? () => {
                  setActiveScope(projectId, stageEnv.id)
                  navigate(
                    `/projects/${projectId}/envs/${stageEnv.id}/containers/${containerId}?tab=${activeTab}`,
                  )
                }
              : undefined
          }
        />
      )}

      {/* Workspace Header */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="flex flex-col gap-1.5">
          {workspaceQuery.isLoading ? (
            <>
              <SkeletonShimmer className="h-8 w-64 rounded-[12px]" />
              <SkeletonShimmer className="h-4 w-96 rounded-[10px]" />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-mono text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-text-primary">
                  {container?.slug ?? containerId}
                </h1>
                <StatusPill
                  status={isActiveProd ? 'published' : 'approved'}
                  label={env.name}
                  pulse={isActiveProd}
                />
              </div>
              <p className="text-[13.5px] text-text-secondary">{subtitleText}</p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab === 'text' ? (
            <>
              <PillButton
                variant="secondary"
                size="md"
                leftIcon={<Download className="h-4 w-4" strokeWidth={1.75} />}
                onClick={handleDownloadSample}
              >
                Download Sample .xlsx
              </PillButton>

              {canEdit && (
                <PillButton
                  variant="secondary"
                  size="md"
                  leftIcon={<Sparkles className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                  onClick={() => {
                    setBatchAiKeyIds([])
                    setBatchAiOpen(true)
                  }}
                >
                  Bulk AI Translate
                </PillButton>
              )}

              {canEdit && (
                <PillButton
                  variant="primary"
                  size="md"
                  leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() =>
                    navigate(
                      `/projects/${projectId}/envs/${envId}/containers/${containerId}/static-texts/new`,
                    )
                  }
                >
                  Add StaticText
                </PillButton>
              )}
            </>
          ) : (
            <>
              <PillButton
                variant="secondary"
                size="md"
                leftIcon={<FolderArchive className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => void handleExportSvgZip()}
                disabled={exportZipMutation.isPending}
              >
                {exportZipMutation.isPending ? 'Packaging...' : 'Export SVG .zip'}
              </PillButton>

              {canEdit && (
                <PillButton
                  variant="primary"
                  size="md"
                  leftIcon={<Upload className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() => setUploadSvgOpen(true)}
                >
                  Upload SVG Key
                </PillButton>
              )}
            </>
          )}
        </div>
      </section>

      {/* SlidingTabs: StaticText <-> Images — SVG Only */}
      <SlidingTabs
        layoutId="container-workspace-tabs"
        value={activeTab}
        onValueChange={handleTabChange}
        items={[
          {
            id: 'text',
            label: 'StaticText',
            badge: summary?.totalKeys ?? container?.staticTextCount ?? 512,
          },
          {
            id: 'svg',
            label: 'Images — SVG Only',
            badge: container?.svgCount ?? 42,
          },
        ]}
      />

      <AnimatePresence mode="wait">
        {activeTab === 'text' ? (
          <motion.div
            key="tab-text"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-5"
          >
            {/* 4-Column Pastel KPI Strip */}
            <section
              aria-label="StaticText KPIs"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0, ease: [0.22, 1, 0.36, 1] }}
              >
                <PastelKpiCard
                  slot="sky"
                  label="Total StaticText Keys"
                  value={summary?.totalKeys ?? 512}
                  subtitle="en-US mandatory base"
                  icon={<FileText className="h-5 w-5" strokeWidth={1.75} />}
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.035, ease: [0.22, 1, 0.36, 1] }}
              >
                <PastelKpiCard
                  slot="mint"
                  label="Published Across Locales"
                  value={`${summary?.publishedPct ?? 91.8}%`}
                  subtitle="Rule QA verified"
                  icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />}
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
              >
                <PastelKpiCard
                  slot="peach"
                  label="Needs Review / Outdated"
                  value={summary?.needsReviewCount ?? 34}
                  subtitle="LQA sign-off pending"
                  icon={<AlertTriangle className="h-5 w-5" strokeWidth={1.75} />}
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.105, ease: [0.22, 1, 0.36, 1] }}
              >
                <PastelKpiCard
                  slot="cream"
                  label="Using en-US Fallback"
                  value={summary?.fallbackCount ?? 18}
                  subtitle="Auto-fallback active"
                  icon={<Globe className="h-5 w-5" strokeWidth={1.75} />}
                />
              </motion.div>
            </section>

            {/* Main Floating Data Table Card */}
            <StaticTextTableCard
              items={items}
              isLoading={staticTextQuery.isLoading}
              search={search}
              onSearchChange={setSearch}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              localeFilter={localeFilter}
              onLocaleFilterChange={setLocaleFilter}
              targetLocales={summary?.targetLocales ?? []}
              filterCounts={
                summary?.filterCounts ?? {
                  all: 512,
                  published: 460,
                  needs_review: 34,
                  ai_draft: 12,
                  missing: 6,
                }
              }
              onOpenEditor={(keyId) =>
                navigate(
                  `/projects/${projectId}/envs/${envId}/containers/${containerId}/static-texts/${encodeURIComponent(keyId)}`,
                )
              }
              onOpenHistory={(keyPath) =>
                navigate(`/admin/audit?key=${encodeURIComponent(keyPath)}`)
              }
              onAiTranslateKeys={(keyIds) => {
                setBatchAiKeyIds(keyIds)
                setBatchAiOpen(true)
              }}
              onSoftDeleteKeys={(keys) => setSoftDeleteTargets(keys)}
              onExportXlsx={(keyIds) => void handleExportXlsx(keyIds)}
              isExporting={exportMutation.isPending}
              canEdit={canEdit}
              canDelete={canDelete}
            />
          </motion.div>
        ) : (
          <motion.div
            key="tab-svg"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <SvgGalleryTab
              projectId={projectId}
              envId={envId}
              containerId={containerId}
              targetLocales={summary?.targetLocales ?? []}
              onManageLocales={(assetId) =>
                navigate(
                  `/projects/${projectId}/envs/${envId}/containers/${containerId}/svgs/${encodeURIComponent(assetId)}`,
                )
              }
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <BatchAiConfiguratorModal
        open={batchAiOpen}
        onOpenChange={setBatchAiOpen}
        title="Bulk AI Translate"
        projectId={projectId}
        envId={envId}
        containerId={containerId}
        containerSlug={container?.slug ?? containerId}
        targetLocales={summary?.targetLocales ?? []}
        selectedKeyIds={batchAiKeyIds}
        totalKeysCount={summary?.totalKeys ?? 512}
        requiresHotfixReason={requiresHotfixReason}
        environmentName={env.name}
        onJobStarted={(jobId) => setActiveJobId(jobId)}
      />

      <SoftDeleteKeyModal
        open={softDeleteTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setSoftDeleteTargets([])
        }}
        projectId={projectId}
        envId={envId}
        containerId={containerId}
        targets={softDeleteTargets}
        requiresHotfixReason={requiresHotfixReason}
        environmentName={env.name}
      />

      <UploadSvgKeyModal
        open={uploadSvgOpen}
        onOpenChange={setUploadSvgOpen}
        projectId={projectId}
        envId={envId}
        containerId={containerId}
        requiresHotfixReason={requiresHotfixReason}
        environmentName={env.name}
      />
    </div>
  )
}

export function ContainerWorkspacePage({
  defaultTab = 'text',
}: {
  defaultTab?: 'text' | 'svg'
}) {
  const {
    projectId: paramProjectId,
    envId: paramEnvId,
    containerId: paramContainerId,
  } = useParams<{
    projectId?: string
    envId?: string
    containerId?: string
  }>()

  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const activeEnvironmentId = useUiShellStore((s) => s.activeEnvironmentId)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const { hasEnvironmentAccess } = usePermissions()
  const navigate = useNavigate()

  const projectId = paramProjectId ?? activeProjectId
  const envId = paramEnvId ?? activeEnvironmentId
  const containerId =
    paramContainerId ?? (defaultTab === 'svg' ? 'ctr-motor-wiring' : 'ctr-drive-sizing')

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
          <p className="mt-1 text-[13px] text-text-secondary">
            You do not have access to this container in the requested environment.
          </p>
          <div className="mt-4">
            <PillButton variant="primary" size="md" onClick={() => navigate('/')}>
              Back to Dashboard
            </PillButton>
          </div>
        </div>
      }
    >
      <ContainerWorkspaceContent
        projectId={projectId}
        envId={envId}
        containerId={containerId}
        defaultTab={defaultTab}
      />
    </RequireScope>
  )
}
