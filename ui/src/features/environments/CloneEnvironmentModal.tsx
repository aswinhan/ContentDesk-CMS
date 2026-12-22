import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Copy, Loader2, ShieldCheck, XCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton, RoundedModal, SpringSwitch } from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  useCheckEnvironmentName,
  useCloneEnvironment,
  type EnvironmentRecord,
} from '@/features/environments/environmentsApi'

const cloneEnvSchema = z.object({
  sourceEnvId: z.string().optional(),
  newName: z
    .string()
    .trim()
    .min(2, 'Environment name must be at least 2 characters.')
    .max(32, 'Environment name must be 32 characters or fewer.')
    .regex(/^[a-zA-Z0-9-]+$/, 'Use letters, numbers, and hyphens only.'),
  notes: z.string().max(240, 'Notes must be 240 characters or fewer.').optional(),
  copyContent: z.boolean(),
})

type CloneEnvFormValues = z.infer<typeof cloneEnvSchema>

export interface CloneEnvironmentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  projectName: string
  environments: EnvironmentRecord[]
  defaultSourceEnvId?: string | null
  onJobStarted?: (jobId: string) => void
}

export function CloneEnvironmentModal({
  open,
  onOpenChange,
  projectId,
  projectName,
  environments,
  defaultSourceEnvId,
  onJobStarted,
}: CloneEnvironmentModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const cloneMutation = useCloneEnvironment()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CloneEnvFormValues>({
    resolver: zodResolver(cloneEnvSchema),
    defaultValues: {
      sourceEnvId:
        defaultSourceEnvId ??
        environments.find((e) => e.name === 'dev')?.id ??
        environments[0]?.id ??
        '',
      newName: '',
      notes: '',
      copyContent: false,
    },
  })

  useEffect(() => {
    if (!open) return
    const fallbackSource =
      environments.find((e) => e.name === 'dev')?.id ??
      defaultSourceEnvId ??
      environments[0]?.id ??
      ''
    reset({
      sourceEnvId: fallbackSource,
      newName: '',
      notes: '',
      copyContent: false,
    })
  }, [open, defaultSourceEnvId, environments, reset])

  const watchedName = watch('newName')
  const watchedCopyContent = watch('copyContent')
  const watchedSourceId = watch('sourceEnvId')
  const selectedSource = environments.find((e) => e.id === watchedSourceId)

  const [debouncedName, setDebouncedName] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedName(watchedName.trim())
    }, 240)
    return () => window.clearTimeout(timer)
  }, [watchedName])

  const nameCheckQuery = useCheckEnvironmentName(
    projectId,
    debouncedName,
    open && debouncedName.length >= 2,
  )
  const isNameTaken = nameCheckQuery.data?.available === false
  const isNameVerified = nameCheckQuery.data?.available === true

  const onSubmit = async (values: CloneEnvFormValues) => {
    if (isNameTaken) return
    try {
      const res = await cloneMutation.mutateAsync({
        projectId,
        sourceEnvId: values.copyContent ? values.sourceEnvId : undefined,
        newName: values.newName,
        notes: values.notes,
        copyContent: values.copyContent,
      })
      onOpenChange(false)
      onJobStarted?.(res.jobId)
    } catch (err) {
      pushToast({
        title: values.copyContent ? 'Clone request failed' : 'Create request failed',
        description: err instanceof Error ? err.message : 'Unable to start environment creation.',
        tone: 'error',
      })
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={onOpenChange}
      maxWidthClass="md:max-w-[540px]"
      title="Create / Clone Environment"
      subtitle={`Create a uniquely named release or empty environment inside ${projectName}.`}
      icon={<Copy className="h-5 w-5" strokeWidth={1.75} />}
      footer={
        <>
          <PillButton variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </PillButton>
          <PillButton
            type="submit"
            form="clone-environment-form"
            variant="primary"
            disabled={cloneMutation.isPending || isNameTaken || debouncedName.length < 2}
          >
            {cloneMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                <span>{watchedCopyContent ? 'Starting Clone...' : 'Creating...'}</span>
              </>
            ) : watchedCopyContent ? (
              'Clone Environment'
            ) : (
              'Create Environment'
            )}
          </PillButton>
        </>
      }
    >
      <form
        id="clone-environment-form"
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="flex flex-col gap-4"
      >
        {/* 1. New / Clone Environment Name + Debounced Live Uniqueness Check */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="clone-new-name"
              className="text-[13px] font-semibold text-text-primary"
            >
              New / Clone Environment Name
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
                    <span>Checking in {projectName}...</span>
                  </>
                ) : isNameVerified ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                    <span>✓ Unique name verified in {projectName}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3 w-3" strokeWidth={1.75} />
                    <span>Name already exists in {projectName}</span>
                  </>
                )}
              </span>
            )}
          </div>
          <input
            id="clone-new-name"
            type="text"
            placeholder="e.g., stage, prod-v3"
            {...register('newName')}
            className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface px-3.5 font-mono text-[13.5px] text-text-primary placeholder:font-sans placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {errors.newName && (
            <p className="text-[12px] font-medium text-status-error">{errors.newName.message}</p>
          )}
        </div>

        {/* 2. Copy Content Toggle (default OFF) */}
        <div className="flex items-start justify-between gap-3 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-kpi-mint-bg text-kpi-mint-text">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold text-text-primary">
                Copy all StaticText translations &amp; localized SVG files
              </span>
              <span className="text-[12px] leading-[1.45] text-text-secondary">
                {watchedCopyContent ? (
                  <>
                    Preserves <span className="font-mono">en-US</span> mandatory base, fallback
                    links, and approved LQA statuses.
                  </>
                ) : (
                  `Starts empty with 0 keys & 0 SVGs inside ${projectName}`
                )}
              </span>
            </div>
          </div>
          <SpringSwitch
            checked={watchedCopyContent}
            onCheckedChange={(val) => setValue('copyContent', val)}
            aria-label="Copy all StaticText translations and localized SVG files"
          />
        </div>

        {/* 3. Conditional Source Environment Selector */}
        {watchedCopyContent && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="clone-source-env"
              className="text-[13px] font-semibold text-text-primary"
            >
              Source Environment
            </label>
            <select
              id="clone-source-env"
              {...register('sourceEnvId')}
              className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface px-3.5 font-mono text-[13px] text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            >
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name} ({env.keyCount.toLocaleString()} keys • {env.svgCount} SVGs)
                </option>
              ))}
            </select>
            {selectedSource && (
              <p className="text-[12px] text-text-secondary">
                Source snapshot:{' '}
                <span className="tabular-nums font-semibold text-text-primary">
                  {selectedSource.keyCount.toLocaleString()} StaticText
                </span>{' '}
                and{' '}
                <span className="tabular-nums font-semibold text-text-primary">
                  {selectedSource.svgCount} SVGs
                </span>{' '}
                across {selectedSource.containerCount} containers.
              </p>
            )}
          </div>
        )}

        {/* 4. Notes (optional) */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="clone-notes" className="text-[13px] font-semibold text-text-primary">
            Notes <span className="font-normal text-text-muted">(optional)</span>
          </label>
          <textarea
            id="clone-notes"
            rows={2}
            placeholder="Release candidate notes, QA sign-off reference, or target milestone..."
            {...register('notes')}
            className="w-full resize-none rounded-[12px] border border-border-subtle bg-surface px-3.5 py-2.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {errors.notes && (
            <p className="text-[12px] font-medium text-status-error">{errors.notes.message}</p>
          )}
        </div>
      </form>
    </RoundedModal>
  )
}
