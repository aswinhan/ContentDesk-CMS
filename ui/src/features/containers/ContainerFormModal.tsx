import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  CheckCircle2,
  Copy,
  Loader2,
  PackagePlus,
  XCircle,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton, RoundedModal } from '@/design-system/primitives'
import { cn } from '@/design-system/utils/cn'
import {
  useCheckContainerName,
  useCreateContainer,
  useDuplicateContainer,
  type ContainerRecord,
} from '@/features/containers/containersApi'

const containerFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Container name must be at least 2 characters.')
    .max(48, 'Container name must be 48 characters or fewer.'),
  description: z
    .string()
    .trim()
    .min(4, 'Provide a short container description.')
    .max(140, 'Description must be 140 characters or fewer.'),
})

type ContainerFormValues = z.infer<typeof containerFormSchema>

export interface ContainerFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'duplicate'
  projectId: string
  envId: string
  envName: string
  sourceContainer?: ContainerRecord | null
  onDuplicateJobStarted?: (jobId: string) => void
}

function toSlugPreview(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function ContainerFormModal({
  open,
  onOpenChange,
  mode,
  projectId,
  envId,
  envName,
  sourceContainer,
  onDuplicateJobStarted,
}: ContainerFormModalProps) {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const createMutation = useCreateContainer()
  const duplicateMutation = useDuplicateContainer()

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<ContainerFormValues>({
    resolver: zodResolver(containerFormSchema),
    defaultValues: {
      name: '',
      description: '',
    },
  })

  useEffect(() => {
    if (!open) return
    if (mode === 'duplicate' && sourceContainer) {
      reset({
        name: `${sourceContainer.slug}-copy`,
        description: sourceContainer.description,
      })
    } else {
      reset({
        name: '',
        description: '',
      })
    }
  }, [open, mode, sourceContainer, reset])

  const watchedName = watch('name')
  const slugPreview = toSlugPreview(watchedName)

  const [debouncedName, setDebouncedName] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedName(watchedName.trim())
    }, 240)
    return () => window.clearTimeout(timer)
  }, [watchedName])

  const nameCheckQuery = useCheckContainerName(
    projectId,
    envId,
    debouncedName,
    open && debouncedName.length >= 2,
  )
  const isNameTaken = nameCheckQuery.data?.available === false
  const isNameVerified = nameCheckQuery.data?.available === true
  const isPending = createMutation.isPending || duplicateMutation.isPending

  const onSubmit = async (values: ContainerFormValues) => {
    if (isNameTaken) return
    try {
      if (mode === 'duplicate' && sourceContainer) {
        const res = await duplicateMutation.mutateAsync({
          projectId,
          envId,
          sourceContainerId: sourceContainer.id,
          name: values.name,
          description: values.description,
        })
        onOpenChange(false)
        onDuplicateJobStarted?.(res.jobId)
      } else {
        const created = await createMutation.mutateAsync({
          projectId,
          envId,
          name: values.name,
          description: values.description,
        })
        pushToast({
          title: `Container "${created.slug}" created`,
          description: `Initialized inside ${envName} with en-US mandatory base.`,
          tone: 'success',
        })
        onOpenChange(false)
      }
    } catch (err) {
      pushToast({
        title: mode === 'duplicate' ? 'Duplicate failed' : 'Create failed',
        description: err instanceof Error ? err.message : 'Unable to save container.',
        tone: 'error',
      })
    }
  }

  return (
    <RoundedModal
      open={open}
      onOpenChange={onOpenChange}
      maxWidthClass="md:max-w-[540px]"
      title={mode === 'duplicate' ? 'Duplicate Container' : 'Create New Container'}
      subtitle={
        mode === 'duplicate' && sourceContainer
          ? `Cloning ${sourceContainer.slug} (${sourceContainer.staticTextCount} StaticText • ${sourceContainer.svgCount} SVGs) in ${envName}`
          : `Create a namespace container inside ${envName} with unique slug validation.`
      }
      icon={
        mode === 'duplicate' ? (
          <Copy className="h-5 w-5" strokeWidth={1.75} />
        ) : (
          <PackagePlus className="h-5 w-5" strokeWidth={1.75} />
        )
      }
      footer={
        <>
          <PillButton variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </PillButton>
          <PillButton
            type="submit"
            form="container-modal-form"
            variant="primary"
            disabled={isPending || isNameTaken || debouncedName.length < 2}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                <span>{mode === 'duplicate' ? 'Duplicating...' : 'Creating...'}</span>
              </>
            ) : mode === 'duplicate' ? (
              'Duplicate Container'
            ) : (
              'Create Container'
            )}
          </PillButton>
        </>
      }
    >
      <form
        id="container-modal-form"
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="flex flex-col gap-4"
      >
        {/* Container Name + Live Unique Validation */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="container-name-input"
              className="text-[13px] font-semibold text-text-primary"
            >
              Container Name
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
                    <span>Checking in {envName}...</span>
                  </>
                ) : isNameVerified ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                    <span>✓ Unique name verified in {envName}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3 w-3" strokeWidth={1.75} />
                    <span>Container already exists in {envName}</span>
                  </>
                )}
              </span>
            )}
          </div>

          <input
            id="container-name-input"
            type="text"
            placeholder="e.g., Inverter Diagnostics"
            {...register('name')}
            className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface px-3.5 text-[14px] text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {errors.name && (
            <p className="text-[12px] font-medium text-status-error">{errors.name.message}</p>
          )}

          {/* Auto-slug preview in JetBrains Mono */}
          <div className="flex items-center gap-2 text-[12px] text-text-muted">
            <span>Auto-slug:</span>
            <span className="rounded-[8px] bg-surface-subtle px-2 py-0.5 font-mono text-[11.5px] font-medium text-text-primary">
              {slugPreview || 'container-slug'}
            </span>
          </div>
        </div>

        {/* Description */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="container-desc-input"
            className="text-[13px] font-semibold text-text-primary"
          >
            Description
          </label>
          <input
            id="container-desc-input"
            type="text"
            placeholder="Core navigation, status badges & telemetry labels"
            {...register('description')}
            className="h-10 w-full rounded-[12px] border border-border-subtle bg-surface px-3.5 text-[14px] text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {errors.description && (
            <p className="text-[12px] font-medium text-status-error">{errors.description.message}</p>
          )}
        </div>
      </form>
    </RoundedModal>
  )
}
