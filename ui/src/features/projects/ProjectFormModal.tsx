import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  CheckCircle2,
  Copy,
  FolderPlus,
  Loader2,
  Lock,
  XCircle,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton, RoundedModal, SpringSwitch } from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  useCheckProjectName,
  useCreateProject,
  useDuplicateProject,
  type ProjectRecord,
} from '@/features/projects/projectsApi'

const projectFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Project name must be at least 2 characters.')
    .max(48, 'Project name must be 48 characters or fewer.'),
  description: z
    .string()
    .trim()
    .min(4, 'Provide a short workspace description.')
    .max(120, 'Description must be 120 characters or fewer.'),
  localeCount: z.number().min(1).max(40),
  includeEnvironments: z.boolean(),
})

type ProjectFormValues = z.infer<typeof projectFormSchema>

export interface ProjectFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'duplicate'
  sourceProject?: ProjectRecord | null
  onDuplicateJobStarted?: (jobId: string) => void
}

export function ProjectFormModal({
  open,
  onOpenChange,
  mode,
  sourceProject,
  onDuplicateJobStarted,
}: ProjectFormModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const createMutation = useCreateProject()
  const duplicateMutation = useDuplicateProject()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      name: '',
      description: '',
      localeCount: 12,
      includeEnvironments: true,
    },
  })

  useEffect(() => {
    if (!open) return
    if (mode === 'duplicate' && sourceProject) {
      reset({
        name: `${sourceProject.name} Copy`,
        description: sourceProject.description,
        localeCount: sourceProject.localeCount,
        includeEnvironments: true,
      })
    } else {
      reset({
        name: '',
        description: '',
        localeCount: 12,
        includeEnvironments: true,
      })
    }
  }, [open, mode, sourceProject, reset])

  const watchedName = watch('name')
  const watchedIncludeEnvs = watch('includeEnvironments')

  const [debouncedName, setDebouncedName] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedName(watchedName.trim())
    }, 240)
    return () => window.clearTimeout(timer)
  }, [watchedName])

  const nameCheckQuery = useCheckProjectName(debouncedName, open && debouncedName.length >= 2)
  const isNameTaken = nameCheckQuery.data?.available === false
  const isNameVerified = nameCheckQuery.data?.available === true
  const isPending = createMutation.isPending || duplicateMutation.isPending

  const onSubmit = async (values: ProjectFormValues) => {
    if (isNameTaken) return
    try {
      if (mode === 'duplicate' && sourceProject) {
        const res = await duplicateMutation.mutateAsync({
          sourceProjectId: sourceProject.id,
          name: values.name,
          description: values.description,
          includeEnvironments: values.includeEnvironments,
        })
        onDuplicateJobStarted?.(res.jobId)
        onOpenChange(false)
      } else {
        const created = await createMutation.mutateAsync({
          name: values.name,
          description: values.description,
          localeCount: values.localeCount,
        })
        pushToast({
          title: `Project "${created.name}" created`,
          description: 'Initialized dev & prod-v1 environments with en-US base locked.',
          tone: 'success',
        })
        onOpenChange(false)
      }
    } catch (err) {
      pushToast({
        title: mode === 'duplicate' ? 'Duplicate failed' : 'Create failed',
        description: err instanceof Error ? err.message : 'Unable to save project.',
        tone: 'error',
      })
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={onOpenChange}
      title={mode === 'duplicate' ? 'Duplicate Project Workspace' : 'Create New Project'}
      subtitle={
        mode === 'duplicate' && sourceProject
          ? `Cloning structure & assets from ${sourceProject.name} (${sourceProject.staticTextCount.toLocaleString()} keys, ${sourceProject.svgCount} SVGs)`
          : 'Initialize a scoped localization project with mandatory en-US source.'
      }
      icon={
        mode === 'duplicate' ? (
          <Copy className="h-5 w-5" strokeWidth={1.75} />
        ) : (
          <FolderPlus className="h-5 w-5" strokeWidth={1.75} />
        )
      }
      footer={
        <>
          <PillButton variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </PillButton>
          <PillButton
            type="submit"
            form="project-modal-form"
            variant="primary"
            disabled={isPending || isNameTaken || debouncedName.length < 2}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                <span>{mode === 'duplicate' ? 'Cloning...' : 'Creating...'}</span>
              </>
            ) : mode === 'duplicate' ? (
              'Duplicate Project'
            ) : (
              'Create Project'
            )}
          </PillButton>
        </>
      }
    >
      <form
        id="project-modal-form"
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="flex flex-col gap-4"
      >
        {/* Project Name + Live Async Unique-Name Verification */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="project-name-input" className="text-[13px] font-semibold text-text-primary">
              Project Name
            </label>
            {debouncedName.length >= 2 && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                  nameCheckQuery.isFetching
                    ? 'bg-surface-subtle text-text-secondary'
                    : isNameVerified
                      ? 'bg-kpi-mint-bg text-kpi-mint-text'
                      : 'bg-brand-soft text-brand-soft-text',
                )}
              >
                {nameCheckQuery.isFetching ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.75} />
                    <span>Checking name...</span>
                  </>
                ) : isNameVerified ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                    <span>✓ Unique project name verified</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3 w-3" strokeWidth={1.75} />
                    <span>Project name already in use</span>
                  </>
                )}
              </span>
            )}
          </div>

          <input
            id="project-name-input"
            type="text"
            placeholder="e.g., MotionControl v3"
            {...register('name')}
            className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface px-3.5 text-[14px] text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {errors.name && (
            <p className="text-[12px] font-medium text-status-error">{errors.name.message}</p>
          )}
          {nameCheckQuery.data?.normalizedSlug && (
            <p className="text-[11.5px] text-text-muted">
              Slug ID:{' '}
              <span className="font-mono text-text-secondary">
                {nameCheckQuery.data.normalizedSlug}
              </span>
            </p>
          )}
        </div>

        {/* Description */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-desc-input" className="text-[13px] font-semibold text-text-primary">
            Description
          </label>
          <input
            id="project-desc-input"
            type="text"
            placeholder="Industrial drive configuration & HMI UI"
            {...register('description')}
            className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface px-3.5 text-[14px] text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {errors.description && (
            <p className="text-[12px] font-medium text-status-error">{errors.description.message}</p>
          )}
        </div>

        {/* Duplicate options */}
        {mode === 'duplicate' && (
          <div className="flex items-center justify-between gap-3 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold text-text-primary">
                Clone all environments &amp; keys
              </span>
              <span className="text-[12px] text-text-secondary">
                Copies dev, stage, and initializes a fresh prod-v1 alias asynchronously.
              </span>
            </div>
            <SpringSwitch
              checked={watchedIncludeEnvs}
              onCheckedChange={(val) => setValue('includeEnvironments', val)}
              aria-label="Clone all environments and keys"
            />
          </div>
        )}

        {/* Mandatory en-US Base Locked Note */}
        <div className="flex items-start gap-3 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-kpi-sky-bg text-kpi-sky-text">
            <Lock className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-text-primary">
                Mandatory <span className="font-mono">en-US</span> Base Locked
              </span>
              <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-text-secondary">
                Fallback Active
              </span>
            </div>
            <p className="text-[12px] leading-[1.45] text-text-secondary">
              Every StaticText key and SVG asset inherits universal automatic{' '}
              <span className="font-mono">en-US</span> fallback across all target locales.
            </p>
          </div>
        </div>
      </form>
    </RoundedModal>
  )
}
