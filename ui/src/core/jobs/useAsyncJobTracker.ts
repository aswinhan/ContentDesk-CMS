import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useUiShellStore } from '@/core/stores/useUiShellStore'

export const asyncJobSchema = z.object({
  jobId: z.string(),
  title: z.string(),
  stage: z.string(),
  progress: z.number().min(0).max(100),
  status: z.enum(['queued', 'running', 'completed', 'failed']),
  error: z.string().optional(),
  invalidateKeys: z.array(z.string()).optional(),
})

export type AsyncJobStatus = z.infer<typeof asyncJobSchema>

export function useAsyncJobTracker(jobId: string | null) {
  const queryClient = useQueryClient()
  const upsertAsyncJob = useUiShellStore((s) => s.upsertAsyncJob)
  const removeAsyncJob = useUiShellStore((s) => s.removeAsyncJob)
  const pushToast = useUiShellStore((s) => s.pushToast)

  const query = useQuery({
    queryKey: ['async-job', jobId],
    enabled: Boolean(jobId),
    queryFn: () =>
      apiRequest(`/jobs/${jobId}`, {
        schema: asyncJobSchema,
      }),
    refetchInterval: (q) => {
      const status = q.state.data?.status
      if (status === 'completed' || status === 'failed') return false
      return 1500
    },
  })

  useEffect(() => {
    if (!query.data) return
    const job = query.data
    upsertAsyncJob({
      jobId: job.jobId,
      title: job.title,
      stage: job.stage,
      progress: job.progress,
      status: job.status,
      error: job.error,
    })

    if (job.status === 'completed') {
      if (job.invalidateKeys) {
        for (const key of job.invalidateKeys) {
          void queryClient.invalidateQueries({ queryKey: [key] })
        }
      }
      const timer = window.setTimeout(() => {
        removeAsyncJob(job.jobId)
      }, 2800)
      return () => window.clearTimeout(timer)
    }

    if (job.status === 'failed') {
      pushToast({
        title: `${job.title} failed`,
        description: job.error ?? 'Background job encountered an error.',
        tone: 'error',
      })
      const timer = window.setTimeout(() => {
        removeAsyncJob(job.jobId)
      }, 3000)
      return () => window.clearTimeout(timer)
    }
  }, [query.data, upsertAsyncJob, removeAsyncJob, queryClient, pushToast])

  return query
}
