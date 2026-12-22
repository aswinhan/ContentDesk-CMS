import { useCallback, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { RequirePermission, useAuth, usePermissions } from '@/core/auth/AuthProvider'
import { useAsyncJobTracker } from '@/core/jobs/useAsyncJobTracker'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { EmptyStateCard } from '@/design-system/primitives/EmptyStateCard'
import { PillButton } from '@/design-system/primitives/PillButton'
import { SkeletonShimmer } from '@/design-system/primitives/SkeletonShimmer'
import { SpringSwitch } from '@/design-system/primitives/SpringSwitch'
import { cn } from '@/design-system/utils/cn'
import { useEnvContainers } from '@/features/containers/containersApi'
import { useProjectEnvironments } from '@/features/environments/environmentsApi'
import {
  ExcelConflictResolverStep,
  type ConflictDecision,
} from '@/features/excel-import/ExcelConflictResolverStep'
import { ExcelFinalIngestStep } from '@/features/excel-import/ExcelFinalIngestStep'
import {
  formatLocaleUnderscore,
  triggerSampleTemplateDownload,
  useCommitExcelImport,
  useDryRunExcelImport,
  useValidateExcelImport,
  type ExcelCommitResponse,
  type ExcelValidateResponse,
} from '@/features/excel-import/excelImportApi'
import { useScopedProjects } from '@/features/projects/projectsApi'
import { mockTargetLocales12 } from '@/mocks/db'

const MAX_FILE_BYTES = 25 * 1024 * 1024
const ACCEPTED_EXTENSIONS = ['.xlsx', '.xls', '.csv']
const DEFAULT_AI_LOCALES = ['de-DE', 'fr-FR', 'ja-JP', 'zh-CN', 'es-ES']

function hasAcceptedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase()
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

function StepBadge({
  stepNumber,
  label,
  active,
  completed,
}: {
  stepNumber: number
  label: string
  active: boolean
  completed?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors duration-150',
        active
          ? 'bg-surface-subtle text-text-primary'
          : completed
            ? 'text-kpi-mint-text'
            : 'text-text-muted',
      )}
    >
      <span
        className={cn(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold tabular-nums transition-colors duration-150',
          active
            ? 'bg-primary text-on-primary shadow-[var(--shadow-cta-glow)]'
            : completed
              ? 'bg-kpi-mint-bg text-kpi-mint-text'
              : 'bg-surface-hover text-text-secondary',
        )}
      >
        {completed ? '✓' : stepNumber}
      </span>
      <span className="whitespace-nowrap">{label}</span>
    </div>
  )
}

function ExcelImportContent() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { hasProjectAccess, hasEnvironmentAccess } = usePermissions()
  const activeProjectId = useUiShellStore((s) => s.activeProjectId)
  const activeEnvironmentId = useUiShellStore((s) => s.activeEnvironmentId)
  const setActiveScope = useUiShellStore((s) => s.setActiveScope)
  const pushToast = useUiShellStore((s) => s.pushToast)

  const projectsQuery = useScopedProjects()
  const scopedProjects = useMemo(
    () => (projectsQuery.data ?? []).filter((p) => hasProjectAccess(p.id)),
    [projectsQuery.data, hasProjectAccess],
  )

  const [selectedProjectId, setSelectedProjectId] = useState<string>(activeProjectId || 'proj-zelda')
  const effectiveProjectId = useMemo(() => {
    if (scopedProjects.some((p) => p.id === selectedProjectId)) return selectedProjectId
    return scopedProjects[0]?.id ?? selectedProjectId
  }, [scopedProjects, selectedProjectId])

  const selectedProject = useMemo(
    () => scopedProjects.find((p) => p.id === effectiveProjectId) ?? null,
    [scopedProjects, effectiveProjectId],
  )

  const environmentsQuery = useProjectEnvironments(effectiveProjectId)
  const scopedEnvs = useMemo(
    () =>
      (environmentsQuery.data ?? []).filter((e) =>
        hasEnvironmentAccess(effectiveProjectId, e.id),
      ),
    [environmentsQuery.data, effectiveProjectId, hasEnvironmentAccess],
  )

  const [selectedEnvId, setSelectedEnvId] = useState<string>(
    activeEnvironmentId || 'env-zelda-stage',
  )
  const effectiveEnvId = useMemo(() => {
    if (scopedEnvs.some((e) => e.id === selectedEnvId)) return selectedEnvId
    const stageEnv = scopedEnvs.find((e) => e.name.toLowerCase() === 'stage')
    return stageEnv?.id ?? scopedEnvs[0]?.id ?? selectedEnvId
  }, [scopedEnvs, selectedEnvId])

  const selectedEnv = useMemo(
    () => scopedEnvs.find((e) => e.id === effectiveEnvId) ?? null,
    [scopedEnvs, effectiveEnvId],
  )

  const isAdminOrManager = user?.roleName === 'Admin' || user?.roleName === 'Manager'

  const containersQuery = useEnvContainers(effectiveProjectId, effectiveEnvId)
  const staticTextContainers = useMemo(
    () => (containersQuery.data ?? []).filter((c) => c.focusType === 'statictext'),
    [containersQuery.data],
  )

  const [selectedContainerId, setSelectedContainerId] = useState<string>('ctr-drive-sizing')
  const effectiveContainerId = useMemo(() => {
    if (staticTextContainers.some((c) => c.id === selectedContainerId)) {
      return selectedContainerId
    }
    return staticTextContainers[0]?.id ?? selectedContainerId
  }, [staticTextContainers, selectedContainerId])

  const selectedContainer = useMemo(
    () => staticTextContainers.find((c) => c.id === effectiveContainerId) ?? null,
    [staticTextContainers, effectiveContainerId],
  )

  // Step state (1 = Upload & Validate, 2 = Resolve Conflicts, 3 = Final Ingest)
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1)

  // Upload & validation state
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const [inlineError, setInlineError] = useState<string | null>(null)
  const [validationResult, setValidationResult] = useState<ExcelValidateResponse | null>(null)

  // Step 2 & 3 state
  const [conflictDecisions, setConflictDecisions] = useState<Record<string, ConflictDecision>>({})
  const [commitResult, setCommitResult] = useState<ExcelCommitResponse | null>(null)
  const [hotfixReason, setHotfixReason] = useState('')
  const [hotfixError, setHotfixError] = useState<string | null>(null)

  // Optional AI auto-translation state
  const [aiAutoTranslate, setAiAutoTranslate] = useState(true)
  const [selectedAiLocales, setSelectedAiLocales] = useState<string[]>(DEFAULT_AI_LOCALES)

  const validateMutation = useValidateExcelImport()
  const dryRunMutation = useDryRunExcelImport()
  const commitMutation = useCommitExcelImport()

  useAsyncJobTracker(commitResult?.aiJobId ?? null)

  const projectLocales = useMemo(() => {
    const count = selectedProject?.localeCount ?? 12
    return mockTargetLocales12.slice(0, Math.max(1, Math.min(count, mockTargetLocales12.length)))
  }, [selectedProject])

  const schemaPreviewLabel = useMemo(() => {
    const previewCount = 4
    const headLocales = projectLocales.slice(0, previewCount).map(formatLocaleUnderscore)
    const remaining = Math.max(0, projectLocales.length - previewCount)
    return `Key | en_US | ${headLocales.join(' | ')}${remaining > 0 ? ` +${remaining}` : ''}`
  }, [projectLocales])

  const newKeysCount = validationResult?.breakdown.newKeys ?? 14
  const charsPerSegment = validationResult?.estimatedCharsPerSegment ?? 70
  const aiSegmentCount = aiAutoTranslate ? newKeysCount * selectedAiLocales.length : 0
  const aiEstimatedChars = aiSegmentCount * charsPerSegment
  const conflictCount = validationResult?.breakdown.modifiedConflicts ?? 4

  const handleProjectChange = (nextProjectId: string) => {
    setSelectedProjectId(nextProjectId)
    setActiveScope(nextProjectId, effectiveEnvId)
  }

  const handleEnvChange = (nextEnvId: string) => {
    setSelectedEnvId(nextEnvId)
    setActiveScope(effectiveProjectId, nextEnvId)
  }

  const handleDownloadSample = () => {
    const slug = selectedContainer?.slug ?? 'drive-sizing-wizard'
    triggerSampleTemplateDownload(slug, [...projectLocales])
    pushToast({
      title: 'Sample template downloaded',
      description: `${slug}_sample_template.xlsx (${projectLocales.length + 2} columns incl. mandatory en_US)`,
      tone: 'success',
    })
  }

  const runValidation = useCallback(
    async (params: {
      fileName: string
      fileSizeBytes: number
      hasEnUsColumn: boolean
      hasDuplicateKeys: boolean
      totalRows?: number
    }) => {
      setInlineError(null)
      try {
        const res = await validateMutation.mutateAsync({
          projectId: effectiveProjectId,
          environmentId: effectiveEnvId,
          containerId: effectiveContainerId,
          ...params,
        })
        setValidationResult(res)
        const initialDecisions: Record<string, ConflictDecision> = {}
        for (const conflict of res.conflicts) {
          initialDecisions[conflict.id] = conflict.defaultDecision
        }
        setConflictDecisions(initialDecisions)
        setCommitResult(null)
        setHotfixError(null)
      } catch (err) {
        setValidationResult(null)
        const message =
          err instanceof Error
            ? err.message
            : 'Spreadsheet validation failed. Check required columns and retry.'
        setInlineError(message)
      }
    },
    [effectiveProjectId, effectiveEnvId, effectiveContainerId, validateMutation],
  )

  const processBrowserFile = useCallback(
    async (file: File) => {
      setInlineError(null)
      if (!hasAcceptedExtension(file.name)) {
        setValidationResult(null)
        setInlineError(
          `Unsupported file format "${file.name}". Please upload an .xlsx, .xls, or .csv spreadsheet.`,
        )
        return
      }
      if (file.size > MAX_FILE_BYTES) {
        setValidationResult(null)
        setInlineError(
          `File "${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 25 MB limit.`,
        )
        return
      }

      const lowerName = file.name.toLowerCase()
      let hasEnUsColumn = !lowerName.includes('missing-enus') && !lowerName.includes('no-enus')
      let hasDuplicateKeys = lowerName.includes('duplicate')
      let totalRows = 526

      if (lowerName.endsWith('.csv')) {
        try {
          const text = await file.text()
          const lines = text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
          if (lines.length > 0) {
            const headers = lines[0]!.split(',').map((h) => h.trim().replace(/^"|"$/g, ''))
            if (!headers.includes('en_US')) {
              hasEnUsColumn = false
            }
            const keys = lines
              .slice(1)
              .map((line) => line.split(',')[0]?.trim().replace(/^"|"$/g, ''))
              .filter(Boolean)
            if (new Set(keys).size !== keys.length) {
              hasDuplicateKeys = true
            }
            if (lines.length > 1) {
              totalRows = lines.length - 1
            }
          }
        } catch {
          // Fall back to server validation
        }
      }

      await runValidation({
        fileName: file.name,
        fileSizeBytes: file.size || 1_468_006,
        hasEnUsColumn,
        hasDuplicateKeys,
        totalRows,
      })
    },
    [runValidation],
  )

  const handleLoadSampleQ4 = async () => {
    await runValidation({
      fileName: 'drive-sizing-wizard_q4_update.xlsx',
      fileSizeBytes: 1_468_006,
      hasEnUsColumn: true,
      hasDuplicateKeys: false,
      totalRows: 526,
    })
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(true)
  }

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    const dropped = e.dataTransfer.files?.[0]
    if (dropped) {
      void processBrowserFile(dropped)
    }
  }

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    if (picked) {
      void processBrowserFile(picked)
    }
    e.target.value = ''
  }

  const toggleLocaleChip = (locale: string) => {
    setSelectedAiLocales((prev) =>
      prev.includes(locale) ? prev.filter((item) => item !== locale) : [...prev, locale],
    )
  }

  const handleDryRun = async () => {
    if (!validationResult) {
      pushToast({
        title: 'Upload required for Dry Run',
        description: 'Drop a spreadsheet or click "Load Sample Q4 Update" first.',
        tone: 'warning',
      })
      return
    }

    try {
      const res = await dryRunMutation.mutateAsync({
        sessionId: validationResult.sessionId,
        projectId: effectiveProjectId,
        environmentId: effectiveEnvId,
        containerId: effectiveContainerId,
        aiAutoTranslate,
        selectedLocales: aiAutoTranslate ? selectedAiLocales : [],
      })
      pushToast({
        title: 'Dry Run Validation Passed',
        description: res.summary,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Dry Run Failed',
        description: err instanceof Error ? err.message : 'Unable to validate import payload.',
        tone: 'error',
      })
    }
  }

  const handleContinueToStep2 = () => {
    if (!validationResult) {
      setInlineError('Please upload a spreadsheet or load the sample Q4 update before continuing.')
      return
    }
    setWizardStep(2)
  }

  const handleDecisionChange = (conflictId: string, decision: 'keep_db' | 'overwrite') => {
    setConflictDecisions((prev) => ({ ...prev, [conflictId]: decision }))
  }

  const handleBulkDecision = (decision: 'keep_db' | 'overwrite') => {
    if (!validationResult) return
    const next: Record<string, ConflictDecision> = {}
    for (const conflict of validationResult.conflicts) {
      next[conflict.id] = decision
    }
    setConflictDecisions(next)
  }

  const executeFinalCommit = async (reason?: string) => {
    if (!validationResult) return
    setHotfixError(null)
    try {
      const res = await commitMutation.mutateAsync({
        sessionId: validationResult.sessionId,
        projectId: effectiveProjectId,
        environmentId: effectiveEnvId,
        containerId: effectiveContainerId,
        resolutions: validationResult.conflicts.map((c) => ({
          id: c.id,
          keyPath: c.keyPath,
          locale: c.locale,
          decision: conflictDecisions[c.id] === 'overwrite' ? 'overwrite' : 'keep_db',
          incomingValue: c.incomingValue,
        })),
        aiAutoTranslate,
        selectedLocales: aiAutoTranslate ? selectedAiLocales : [],
        hotfixReason: reason,
      })
      setCommitResult(res)
      setWizardStep(3)
      pushToast({
        title: 'Excel Import Committed',
        description: `Batch ${res.batchId} • +${res.insertedCount} inserted, ${res.overwrittenCount} overwritten, 0 deleted`,
        tone: 'success',
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to commit Excel import.'
      if (selectedEnv?.isActiveProduction) {
        setHotfixError(message)
      } else {
        pushToast({
          title: 'Commit Failed',
          description: message,
          tone: 'error',
        })
      }
    }
  }

  const handleContinueToFinalIngest = () => {
    if (selectedEnv?.isActiveProduction) {
      setCommitResult(null)
      setWizardStep(3)
      return
    }
    void executeFinalCommit()
  }

  return (
    <div className="mx-auto flex w-full max-w-[980px] flex-col gap-5 pb-28">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.02em] text-text-primary">
            Smart Excel Import
          </h1>
          <p className="mt-1 text-[13.5px] text-text-secondary">
            Additive &amp; non-destructive StaticText import. New keys are inserted, identical rows
            skipped, modified rows reviewed in Step 2, and omitted rows are never deleted.
          </p>
        </div>
      </div>

      {/* 3-Step Horizontal Pill Stepper (14px white/graphite pill bar) */}
      <div
        role="navigation"
        aria-label="Excel import steps"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-border-subtle bg-surface px-4 py-2.5 shadow-[var(--shadow-resting)]"
      >
        <StepBadge
          stepNumber={1}
          label="1. Upload & Validate"
          active={wizardStep === 1}
          completed={wizardStep > 1}
        />
        <span className="hidden h-px flex-1 bg-border-subtle sm:block" aria-hidden="true" />
        <StepBadge
          stepNumber={2}
          label={`2. Resolve Conflicts (${conflictCount})`}
          active={wizardStep === 2}
          completed={wizardStep > 2}
        />
        <span className="hidden h-px flex-1 bg-border-subtle sm:block" aria-hidden="true" />
        <StepBadge stepNumber={3} label="3. Final Ingest" active={wizardStep === 3} />
      </div>

      <AnimatePresence mode="wait">
        {wizardStep === 1 ? (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-5"
          >
            {/* Card 1: Target Destination & Sample Template */}
            <section
              aria-labelledby="excel-step1-dest-heading"
              className="rounded-[20px] border border-border-subtle bg-surface p-5 shadow-[var(--shadow-resting)] sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2
                    id="excel-step1-dest-heading"
                    className="text-[16px] font-bold tracking-[-0.01em] text-text-primary"
                  >
                    1. Target Destination &amp; Sample Template
                  </h2>
                  <p className="mt-0.5 text-[13px] text-text-secondary">
                    StaticText keys only. Template columns adapt dynamically to the selected
                    project&apos;s active locales.
                  </p>
                </div>

                <div className="flex flex-col items-start gap-1.5 sm:items-end">
                  <PillButton
                    variant="secondary"
                    size="sm"
                    onClick={handleDownloadSample}
                    leftIcon={<Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
                  >
                    ↓ Download Container Sample (.xlsx)
                  </PillButton>
                  <code className="rounded-[8px] bg-surface-subtle px-2.5 py-1 font-mono text-[11.5px] text-text-secondary">
                    {schemaPreviewLabel}
                  </code>
                </div>
              </div>

              {/* Three Scoped Dropdowns */}
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {/* Project */}
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-semibold text-text-secondary">Project</span>
                  <select
                    aria-label="Target Project"
                    value={effectiveProjectId}
                    onChange={(e) => handleProjectChange(e.target.value)}
                    className="h-10 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] font-medium text-text-primary transition-colors focus:border-primary focus:outline-none"
                  >
                    {scopedProjects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name} ({project.localeCount} locales)
                      </option>
                    ))}
                  </select>
                </label>

                {/* Environment */}
                <label className="flex flex-col gap-1.5">
                  <span className="flex items-center justify-between text-[12px] font-semibold text-text-secondary">
                    <span>Environment</span>
                    {selectedEnv?.isActiveProduction && isAdminOrManager && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-semibold text-brand-soft-text">
                        <AlertTriangle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        Active Production
                      </span>
                    )}
                  </span>
                  <select
                    aria-label="Target Environment"
                    value={effectiveEnvId}
                    onChange={(e) => handleEnvChange(e.target.value)}
                    className={cn(
                      'h-10 rounded-[12px] border bg-surface-subtle px-3 text-[13.5px] font-medium text-text-primary transition-colors focus:border-primary focus:outline-none',
                      selectedEnv?.isActiveProduction
                        ? 'border-primary/40'
                        : 'border-border-subtle',
                    )}
                  >
                    {scopedEnvs.map((env) => (
                      <option key={env.id} value={env.id}>
                        {env.name}
                        {env.isActiveProduction ? ' (Active Production)' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Container */}
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-semibold text-text-secondary">
                    Container (StaticText)
                  </span>
                  <select
                    aria-label="Target Container"
                    value={effectiveContainerId}
                    onChange={(e) => setSelectedContainerId(e.target.value)}
                    className="h-10 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] font-medium text-text-primary transition-colors focus:border-primary focus:outline-none"
                  >
                    {staticTextContainers.map((ctr) => (
                      <option key={ctr.id} value={ctr.id}>
                        {ctr.slug} ({ctr.staticTextCount} keys)
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            {/* Card 2: Upload Spreadsheet & Additive Diff Preview */}
            <section
              aria-labelledby="excel-step1-upload-heading"
              className="rounded-[20px] border border-border-subtle bg-surface p-5 shadow-[var(--shadow-resting)] sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="excel-step1-upload-heading"
                    className="text-[16px] font-bold tracking-[-0.01em] text-text-primary"
                  >
                    2. Upload Spreadsheet &amp; Additive Diff Preview
                  </h2>
                  <p className="mt-0.5 text-[13px] text-text-secondary">
                    Accepts <span className="font-mono text-[12px]">.xlsx</span>,{' '}
                    <span className="font-mono text-[12px]">.xls</span>, or{' '}
                    <span className="font-mono text-[12px]">.csv</span> up to 25 MB. Requires{' '}
                    <span className="font-mono text-[12px] font-semibold text-text-primary">
                      en_US
                    </span>{' '}
                    source column.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleLoadSampleQ4()}
                  disabled={validateMutation.isPending}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface-subtle px-3 py-1.5 text-[12px] font-semibold text-text-primary transition-colors hover:bg-surface-hover disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  Load Sample Q4 Update
                </button>
              </div>

              {/* Interactive Dashed 16px Dropzone */}
              <motion.div
                data-testid="excel-dropzone"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                animate={{ scale: isDragOver ? 1.01 : 1 }}
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className={cn(
                  'mt-4 flex flex-col items-center justify-center rounded-[16px] border-2 border-dashed px-6 py-8 text-center transition-colors duration-150',
                  isDragOver
                    ? 'border-primary bg-brand-soft/45'
                    : 'border-border-strong bg-surface-subtle/60 hover:border-text-muted',
                )}
              >
                <div
                  className={cn(
                    'flex h-12 w-12 items-center justify-center rounded-[14px] transition-colors',
                    isDragOver
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface text-text-secondary shadow-[var(--shadow-resting)]',
                  )}
                >
                  <UploadCloud className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                </div>

                <p className="mt-3 text-[14px] font-semibold text-text-primary">
                  Drag &amp; drop your localization spreadsheet here
                </p>
                <p className="mt-1 text-[12.5px] text-text-secondary">
                  .xlsx, .xls, .csv • Max 25 MB • Non-destructive additive diff
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <PillButton
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Browse File
                  </PillButton>
                  <input
                    ref={fileInputRef}
                    data-testid="excel-file-input"
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                </div>
              </motion.div>

              {/* Inline Validation Error */}
              <AnimatePresence>
                {inlineError && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-[14px] border border-error/30 bg-brand-soft px-4 py-3 text-[13px] text-brand-soft-text"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="flex-1 font-medium">{inlineError}</span>
                    <button
                      type="button"
                      onClick={() => setInlineError(null)}
                      aria-label="Dismiss error"
                      className="cursor-pointer rounded-full p-0.5 hover:bg-surface/40"
                    >
                      <X className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Upload Scanning Shimmer Bar */}
              <AnimatePresence>
                {validateMutation.isPending && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    data-testid="excel-scanning-shimmer"
                    className="mt-4 flex flex-col gap-2 rounded-[14px] border border-border-subtle bg-surface-subtle p-4"
                  >
                    <div className="flex items-center justify-between text-[12.5px] font-semibold text-text-secondary">
                      <span>Scanning spreadsheet rows &amp; verifying en_US schema...</span>
                      <span className="font-mono text-[11.5px]">Parsing</span>
                    </div>
                    <SkeletonShimmer className="h-3 w-full rounded-full" />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Soft-Mint Uploaded Status Card + 4 Staggered Pastel Breakdown Tiles */}
              <AnimatePresence>
                {validationResult && !validateMutation.isPending && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="mt-4 flex flex-col gap-4"
                  >
                    {/* Soft-Mint Uploaded Status Card */}
                    <div className="flex flex-col gap-2 rounded-[14px] border border-kpi-mint-text/20 bg-kpi-mint-bg/65 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-kpi-mint-tile text-kpi-mint-text">
                          <FileSpreadsheet className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-text-primary tabular-nums">
                            {validationResult.fileName} • {validationResult.fileSizeLabel} •{' '}
                            {validationResult.totalRows} rows parsed
                          </p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-semibold text-kpi-mint-text">
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            ✓ Mandatory en_US column verified
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-label="Remove uploaded spreadsheet"
                        onClick={() => setValidationResult(null)}
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center self-end rounded-full text-text-secondary transition-colors hover:bg-surface/70 hover:text-text-primary sm:self-center"
                      >
                        <X className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>

                    {/* 4 Staggered Mini Pastel Breakdown Tiles */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        {
                          id: 'new',
                          value: `+${validationResult.breakdown.newKeys}`,
                          label: 'New Keys',
                          toneClass: 'bg-kpi-mint-bg text-kpi-mint-text',
                        },
                        {
                          id: 'identical',
                          value: `${validationResult.breakdown.identicalSkipped}`,
                          label: 'Identical • Auto-skipped',
                          toneClass: 'bg-surface-subtle text-text-primary',
                        },
                        {
                          id: 'modified',
                          value: `${validationResult.breakdown.modifiedConflicts}`,
                          label: 'Modified • Review in Step 2 Diff',
                          toneClass: 'bg-kpi-peach-bg text-kpi-peach-text',
                        },
                        {
                          id: 'deleted',
                          value: `${validationResult.breakdown.deletedCount}`,
                          label: 'Deleted • Omitted rows preserved',
                          toneClass: 'bg-kpi-sky-bg text-kpi-sky-text',
                        },
                      ].map((tile, idx) => (
                        <motion.div
                          key={tile.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.22,
                            delay: idx * 0.035,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={cn(
                            'rounded-[14px] px-4 py-3 shadow-[var(--shadow-resting)]',
                            tile.toneClass,
                          )}
                        >
                          <div className="text-[22px] font-bold tracking-[-0.02em] tabular-nums">
                            {tile.value}
                          </div>
                          <div className="mt-0.5 text-[12px] font-semibold opacity-90">
                            {tile.label}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* Card 3: Optional AI Auto-Translation for Blank Target Cells */}
            <section
              aria-labelledby="excel-step1-ai-heading"
              className="rounded-[20px] border border-border-subtle bg-surface p-5 shadow-[var(--shadow-resting)] sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2
                    id="excel-step1-ai-heading"
                    className="text-[16px] font-bold tracking-[-0.01em] text-text-primary"
                  >
                    3. Optional AI Auto-Translation for Blank Target Cells
                  </h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-kpi-sky-bg px-3 py-1 text-[11.5px] font-semibold text-kpi-sky-text">
                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Central Corporate AI Engine (Admin Managed)
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-[12.5px] font-semibold text-text-secondary">
                    Translate empty target cells automatically
                  </span>
                  <SpringSwitch
                    checked={aiAutoTranslate}
                    onCheckedChange={setAiAutoTranslate}
                    aria-label="Translate empty target cells automatically"
                  />
                </div>
              </div>

              <AnimatePresence initial={false}>
                {aiAutoTranslate && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 flex flex-col gap-4 border-t border-border-subtle pt-4">
                      <div>
                        <p className="text-[12px] font-semibold text-text-secondary">
                          Target Locales for Blank-Cell AI Drafts ({selectedAiLocales.length}{' '}
                          selected)
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {projectLocales.map((locale) => {
                            const selected = selectedAiLocales.includes(locale)
                            return (
                              <button
                                key={locale}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => toggleLocaleChip(locale)}
                                className={cn(
                                  'cursor-pointer rounded-full px-3 py-1 font-mono text-[12px] font-semibold transition-colors duration-150',
                                  selected
                                    ? 'bg-chip-active-bg text-chip-active-text'
                                    : 'border border-border-subtle bg-surface-subtle text-text-secondary hover:bg-surface-hover',
                                )}
                              >
                                {locale}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 rounded-[14px] bg-surface-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="inline-flex items-center gap-2 text-[12.5px] text-text-secondary">
                          <Lock className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                          <span>
                            Protected symbols (<code className="font-mono">λ, π, Ω, Δ</code>),{' '}
                            <code className="font-mono">{'{placeholders}'}</code> &amp; corporate
                            glossary terms remain locked.
                          </span>
                        </p>
                        <p
                          data-testid="ai-estimation-footer"
                          className="shrink-0 font-mono text-[12px] font-semibold text-text-primary tabular-nums"
                        >
                          {newKeysCount} new keys × {selectedAiLocales.length} locales ={' '}
                          {aiSegmentCount} AI segments • ~{aiEstimatedChars.toLocaleString()} estimated
                          chars
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </motion.div>
        ) : wizardStep === 2 ? (
          <ExcelConflictResolverStep
            conflicts={validationResult?.conflicts ?? []}
            decisions={conflictDecisions}
            newKeysCount={validationResult?.breakdown.newKeys ?? 14}
            skippedCount={validationResult?.breakdown.identicalSkipped ?? 508}
            deletedCount={validationResult?.breakdown.deletedCount ?? 0}
            isCommitting={commitMutation.isPending}
            onDecisionChange={handleDecisionChange}
            onBulkDecision={handleBulkDecision}
            onBackToUpload={() => setWizardStep(1)}
            onCancelImport={() => {
              setValidationResult(null)
              setConflictDecisions({})
              setWizardStep(1)
              navigate('/containers')
            }}
            onContinueToFinalIngest={handleContinueToFinalIngest}
          />
        ) : (
          <ExcelFinalIngestStep
            isActiveProduction={Boolean(selectedEnv?.isActiveProduction)}
            hotfixReason={hotfixReason}
            onHotfixReasonChange={setHotfixReason}
            hotfixError={hotfixError}
            isCommitting={commitMutation.isPending}
            commitResult={commitResult}
            onConfirmProdCommit={() => void executeFinalCommit(hotfixReason)}
            onBackToStep2={() => setWizardStep(2)}
            onReturnToContainer={() =>
              navigate(
                `/projects/${effectiveProjectId}/envs/${effectiveEnvId}/containers/${effectiveContainerId}`,
              )
            }
            onViewAuditBatch={() => navigate('/admin/audit')}
          />
        )}
      </AnimatePresence>

      {/* Sticky Bottom Floating Action Bar (20px card) */}
      {wizardStep === 1 && (
        <div className="sticky bottom-4 z-20 rounded-[20px] border border-border-subtle bg-surface-elevated/95 px-5 py-3.5 shadow-[var(--shadow-floating)] backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PillButton
              variant="ghost"
              size="md"
              onClick={() => {
                setValidationResult(null)
                setInlineError(null)
                navigate('/containers')
              }}
            >
              Cancel
            </PillButton>

            <div className="flex flex-wrap items-center gap-2.5">
              <PillButton
                variant="secondary"
                size="md"
                loading={dryRunMutation.isPending}
                onClick={() => void handleDryRun()}
              >
                Validate Only (Dry Run)
              </PillButton>
              <PillButton
                variant="primary"
                size="md"
                disabled={!validationResult || validateMutation.isPending}
                onClick={handleContinueToStep2}
                rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              >
                {`Continue to Resolve ${conflictCount} Conflicts →`}
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function ExcelImportPage() {
  return (
    <RequirePermission
      permission="Excel.Import"
      fallback={
        <div className="mx-auto max-w-[680px] py-10">
          <EmptyStateCard
            icon={<FileSpreadsheet className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
            title="Excel Import Access Required"
            description="Your current role does not include the Excel.Import permission. Contact a ContentDesk Admin or Manager to request access."
          />
        </div>
      }
    >
      <ExcelImportContent />
    </RequirePermission>
  )
}
