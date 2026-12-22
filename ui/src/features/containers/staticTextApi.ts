import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'
import { containerSchema } from '@/features/containers/containersApi'

export const contentStatusSchema = z.enum([
  'published',
  'approved',
  'ai_draft',
  'needs_review',
  'outdated',
  'qa_error',
  'missing',
])

export type ContentStatusKind = z.infer<typeof contentStatusSchema>

export const staticTextLocaleSchema = z.object({
  locale: z.string(),
  value: z.string(),
  status: contentStatusSchema,
  lqaConfidence: z.number().optional(),
  updatedBy: z.string(),
  updatedAt: z.string(),
})

export type StaticTextLocaleEntry = z.infer<typeof staticTextLocaleSchema>

export const staticTextKeySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  environmentId: z.string(),
  containerId: z.string(),
  keyPath: z.string(),
  enUsValue: z.string(),
  maxLength: z.number(),
  translations: z.record(z.string(), staticTextLocaleSchema),
})

export type StaticTextKeyRecord = z.infer<typeof staticTextKeySchema>

export const containerWorkspaceSchema = z.object({
  container: containerSchema,
  summary: z.object({
    totalKeys: z.number(),
    publishedPct: z.number(),
    needsReviewCount: z.number(),
    fallbackCount: z.number(),
    targetLocales: z.array(z.string()),
    filterCounts: z.object({
      all: z.number(),
      published: z.number(),
      needs_review: z.number(),
      ai_draft: z.number(),
      missing: z.number(),
    }),
  }),
})

export type ContainerWorkspaceData = z.infer<typeof containerWorkspaceSchema>

export const staticTextListSchema = z.object({
  items: z.array(staticTextKeySchema),
  total: z.number(),
})

export const softDeleteResponseSchema = z.object({
  deletedIds: z.array(z.string()),
  auditHash: z.string(),
})

export const batchAiResponseSchema = z.object({
  jobId: z.string(),
})

export const exportXlsxResponseSchema = z.object({
  filename: z.string(),
  rowCount: z.number(),
  blankTargetsDefault: z.boolean(),
})

export function useContainerWorkspace(projectId: string, envId: string, containerId: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['container-workspace', projectId, envId, containerId, user?.id ?? 'anon'],
    enabled: Boolean(user && projectId && envId && containerId),
    queryFn: () =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}`,
        {
          schema: containerWorkspaceSchema,
        },
      ),
  })
}

export function useStaticTextKeys(
  projectId: string,
  envId: string,
  containerId: string,
  filters: { search: string; status: string; locale: string },
) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [
      'static-text',
      projectId,
      envId,
      containerId,
      filters.search,
      filters.status,
      filters.locale,
      user?.id ?? 'anon',
    ],
    enabled: Boolean(user && projectId && envId && containerId),
    queryFn: () => {
      const qs = new URLSearchParams()
      if (filters.search.trim()) qs.set('search', filters.search.trim())
      if (filters.status && filters.status !== 'all') qs.set('status', filters.status)
      if (filters.locale && filters.locale !== 'all') qs.set('locale', filters.locale)
      const queryStr = qs.toString()
      return apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/static-text${queryStr ? `?${queryStr}` : ''}`,
        {
          schema: staticTextListSchema,
        },
      )
    },
  })
}

export interface SoftDeleteInput {
  projectId: string
  envId: string
  containerId: string
  keyIds: string[]
  reason: string
  hotfixReason?: string
}

export function useSoftDeleteStaticText() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, envId, containerId, ...body }: SoftDeleteInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/static-text/soft-delete`,
        {
          method: 'POST',
          body,
          schema: softDeleteResponseSchema,
        },
      ),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['static-text'] })
      const previous = queryClient.getQueriesData<{ items: StaticTextKeyRecord[]; total: number }>({
        queryKey: ['static-text'],
      })
      queryClient.setQueriesData<{ items: StaticTextKeyRecord[]; total: number }>(
        { queryKey: ['static-text'] },
        (old) => {
          if (!old) return old
          const filtered = old.items.filter((item) => !variables.keyIds.includes(item.id))
          return { items: filtered, total: filtered.length }
        },
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          queryClient.setQueryData(key, data)
        }
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['static-text'] })
      void queryClient.invalidateQueries({ queryKey: ['container-workspace'] })
      void queryClient.invalidateQueries({ queryKey: ['containers'] })
    },
  })
}

export interface BatchAiInput {
  projectId: string
  envId: string
  containerId: string
  keyIds: string[]
  targetLocales: string[]
  overwriteExisting: boolean
  hotfixReason?: string
}

export function useBatchAiTranslate() {
  return useMutation({
    mutationFn: ({ projectId, envId, containerId, ...body }: BatchAiInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/static-text/batch-ai`,
        {
          method: 'POST',
          body,
          schema: batchAiResponseSchema,
        },
      ),
  })
}

export interface ExportXlsxInput {
  projectId: string
  envId: string
  containerId: string
  keyIds?: string[]
  locale?: string
}

export function useExportStaticTextXlsx() {
  return useMutation({
    mutationFn: ({ projectId, envId, containerId, ...body }: ExportXlsxInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/static-text/export-xlsx`,
        {
          method: 'POST',
          body,
          schema: exportXlsxResponseSchema,
        },
      ),
  })
}

const PROTECTED_EXTRACTOR =
  /(\{\{[^}]+\}\}|\{[a-zA-Z0-9_.-]+\}|%[sdif]|2π|ΔT|[πλΩΔ±≤≥°])/g

export function extractProtectedTokens(text: string): string[] {
  const matches = text.match(PROTECTED_EXTRACTOR)
  if (!matches) return []
  return Array.from(new Set(matches))
}
