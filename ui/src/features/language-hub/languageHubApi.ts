import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const glossaryEntrySchema = z.object({
  id: z.string(),
  term: z.string(),
  targetLocale: z.string(),
  preferredTranslation: z.string(),
  forbidden: z.boolean(),
  domain: z.string(),
  ruleType: z.enum(['non_translatable', 'protected_symbol', 'approved_equivalent', 'forbidden']),
  scope: z.enum(['global', 'proj-zelda', 'proj-goselect', 'proj-servo']),
  scopeLabel: z.string(),
  equivalents: z.record(z.string(), z.string()),
  usageCount: z.number(),
  enabled: z.boolean(),
  overriddenByProject: z.boolean().optional(),
})

export type GlossaryEntryRecord = z.infer<typeof glossaryEntrySchema>

export const glossaryResponseSchema = z.object({
  items: z.array(glossaryEntrySchema),
  summary: z.object({
    totalGlossaryTerms: z.number(),
    totalTmPairs: z.number(),
  }),
})

export const tmEntrySchema = z.object({
  id: z.string(),
  sourceText: z.string(),
  targetLocale: z.string(),
  targetText: z.string(),
  scope: z.enum(['global', 'proj-zelda', 'proj-goselect', 'proj-servo']),
  scopeLabel: z.string(),
  usageCount: z.number(),
  approvedBy: z.string(),
  updatedAt: z.string(),
})

export type TmEntryRecord = z.infer<typeof tmEntrySchema>

export const tmResponseSchema = z.object({
  items: z.array(tmEntrySchema),
})

export const centralBatchAiResponseSchema = z.object({
  jobId: z.string(),
})

export function useGlossaryTerms(projectId: string, filter: string, search: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['language-hub-glossary', projectId, filter, search, user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () => {
      const qs = new URLSearchParams()
      if (projectId) qs.set('projectId', projectId)
      if (filter && filter !== 'all') qs.set('filter', filter)
      if (search.trim()) qs.set('search', search.trim())
      return apiRequest(`/language-hub/glossary?${qs.toString()}`, {
        schema: glossaryResponseSchema,
      })
    },
  })
}

export function useCreateGlossaryTerm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      term: string
      ruleType: GlossaryEntryRecord['ruleType']
      scope: GlossaryEntryRecord['scope']
      preferredTranslation: string
      equivalents: Record<string, string>
      domain: string
    }) =>
      apiRequest('/language-hub/glossary', {
        method: 'POST',
        body,
        schema: glossaryEntrySchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['language-hub-glossary'] })
    },
  })
}

export function useUpdateGlossaryTerm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      termId,
      ...body
    }: {
      termId: string
      enabled?: boolean
      preferredTranslation?: string
      equivalents?: Record<string, string>
    }) =>
      apiRequest(`/language-hub/glossary/${encodeURIComponent(termId)}`, {
        method: 'PUT',
        body,
        schema: glossaryEntrySchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['language-hub-glossary'] })
    },
  })
}

export function useTranslationMemory(projectId: string, search: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['language-hub-tm', projectId, search, user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () => {
      const qs = new URLSearchParams()
      if (projectId) qs.set('projectId', projectId)
      if (search.trim()) qs.set('search', search.trim())
      return apiRequest(`/language-hub/tm?${qs.toString()}`, {
        schema: tmResponseSchema,
      })
    },
  })
}

export interface CentralBatchAiInput {
  projectId: string
  envId: string
  containerId: string
  keyIds: string[]
  targetLocales: string[]
  tone: 'less_formal' | 'technical' | 'more_formal'
  overwriteExisting: boolean
  hotfixReason?: string
}

export function useCentralBatchAiTranslate() {
  return useMutation({
    mutationFn: (body: CentralBatchAiInput) =>
      apiRequest('/ai/translate/batch', {
        method: 'POST',
        body,
        schema: centralBatchAiResponseSchema,
      }),
  })
}
