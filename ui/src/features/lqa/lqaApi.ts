import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const lqaQueueItemSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  projectSlot: z.enum(['sky', 'mint', 'peach']),
  environmentId: z.string(),
  environmentName: z.string(),
  containerId: z.string(),
  containerSlug: z.string(),
  keyPath: z.string(),
  locale: z.string(),
  category: z.enum(['qa_error', 'ai_draft', 'outdated']),
  confidence: z.number(),
  sourceText: z.string(),
  previousSourceText: z.string().optional(),
  targetText: z.string(),
  maxLength: z.number(),
  aiCritique: z.string().optional(),
  suggestedFix: z.string().optional(),
  updatedAt: z.string(),
})

export type LqaQueueItemRecord = z.infer<typeof lqaQueueItemSchema>

export const lqaQueueResponseSchema = z.object({
  items: z.array(lqaQueueItemSchema),
  summary: z.object({
    pendingCount: z.number(),
    blockingErrorCount: z.number(),
    passingCount: z.number(),
    avgConfidence: z.number(),
    approvedToday: z.number(),
    scopeSummary: z.string(),
    filterCounts: z.object({
      all: z.number(),
      qa_error: z.number(),
      ai_draft: z.number(),
      outdated: z.number(),
    }),
  }),
})

export const lqaApproveResponseSchema = z.object({
  approvedId: z.string(),
  auditHash: z.string(),
})

export const lqaRejectResponseSchema = z.object({
  rejectedId: z.string(),
  auditHash: z.string(),
})

export const lqaApprovePassingResponseSchema = z.object({
  approvedIds: z.array(z.string()),
  approvedCount: z.number(),
})

export const lqaSaveEditResponseSchema = z.object({
  item: lqaQueueItemSchema,
})

export function useLqaQueue(filters: {
  search: string
  filter: string
  projectId: string
  locale: string
  sort: string
}) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [
      'lqa-queue',
      filters.search,
      filters.filter,
      filters.projectId,
      filters.locale,
      filters.sort,
      user?.id ?? 'anon',
    ],
    enabled: Boolean(user),
    queryFn: () => {
      const qs = new URLSearchParams()
      if (filters.search.trim()) qs.set('search', filters.search.trim())
      if (filters.filter && filters.filter !== 'all') qs.set('filter', filters.filter)
      if (filters.projectId && filters.projectId !== 'all') qs.set('projectId', filters.projectId)
      if (filters.locale && filters.locale !== 'all') qs.set('locale', filters.locale)
      if (filters.sort) qs.set('sort', filters.sort)
      const q = qs.toString()
      return apiRequest(`/lqa/queue${q ? `?${q}` : ''}`, {
        schema: lqaQueueResponseSchema,
      })
    },
  })
}

export function useSaveLqaEdit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, targetText }: { itemId: string; targetText: string }) =>
      apiRequest(`/lqa/queue/${encodeURIComponent(itemId)}`, {
        method: 'PUT',
        body: { targetText },
        schema: lqaSaveEditResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lqa-queue'] })
    },
  })
}

export function useApproveLqaItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, targetText }: { itemId: string; targetText?: string }) =>
      apiRequest(`/lqa/queue/${encodeURIComponent(itemId)}/approve`, {
        method: 'POST',
        body: targetText !== undefined ? { targetText } : {},
        schema: lqaApproveResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lqa-queue'] })
    },
  })
}

export function useRejectLqaItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, reason }: { itemId: string; reason: string }) =>
      apiRequest(`/lqa/queue/${encodeURIComponent(itemId)}/reject`, {
        method: 'POST',
        body: { reason },
        schema: lqaRejectResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lqa-queue'] })
    },
  })
}

export function useApproveAllPassingLqa() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiRequest('/lqa/queue/approve-passing', {
        method: 'POST',
        body: {},
        schema: lqaApprovePassingResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lqa-queue'] })
    },
  })
}
