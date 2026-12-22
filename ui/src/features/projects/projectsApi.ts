import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const projectSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  activeProdEnvId: z.string(),
  activeProdLabel: z.string(),
  envCount: z.number(),
  staticTextCount: z.number(),
  svgCount: z.number(),
  localeCount: z.number(),
  completionPct: z.number(),
  segmentBreakdown: z.object({
    publishedPct: z.number(),
    approvedPct: z.number(),
    draftPct: z.number(),
  }),
  pendingLqaCount: z.number(),
  contributors: z.array(z.string()),
  iconName: z.enum(['cpu', 'shopping-cart', 'zap']),
  slotColor: z.enum(['sky', 'mint', 'peach']),
})

export type ProjectRecord = z.infer<typeof projectSchema>

export const lqaPreviewItemSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  projectSlot: z.enum(['sky', 'mint', 'peach']),
  keyPath: z.string(),
  locale: z.string(),
  ruleQaLabel: z.string(),
  ruleQaStatus: z.enum(['approved', 'qa_error', 'needs_review']),
})

export type LqaPreviewItem = z.infer<typeof lqaPreviewItemSchema>

export const auditEntrySchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  actorName: z.string(),
  actorEmail: z.string(),
  action: z.string(),
  projectId: z.string(),
  environmentName: z.string(),
  targetKey: z.string(),
  beforeValue: z.string(),
  afterValue: z.string(),
  sha256Hash: z.string(),
  hotfixReason: z.string().optional(),
})

export type AuditEntry = z.infer<typeof auditEntrySchema>

export const dashboardSummarySchema = z.object({
  lqaQueue: z.array(lqaPreviewItemSchema),
  recentAudit: z.array(auditEntrySchema),
  ruleQaFlagsCount: z.number(),
  aiDraftsCount: z.number(),
  activeLocalesCount: z.number(),
})

export type DashboardSummary = z.infer<typeof dashboardSummarySchema>

export const checkNameResponseSchema = z.object({
  available: z.boolean(),
  normalizedSlug: z.string(),
})

export const duplicateProjectResponseSchema = z.object({
  jobId: z.string(),
  projectId: z.string(),
})

export interface CreateProjectInput {
  name: string
  description: string
  iconName?: 'cpu' | 'shopping-cart' | 'zap'
  localeCount: number
}

export interface DuplicateProjectInput {
  sourceProjectId: string
  name: string
  description: string
  includeEnvironments: boolean
}

export function useScopedProjects() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['projects', user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () =>
      apiRequest('/projects', {
        schema: z.array(projectSchema),
      }),
  })
}

export function useDashboardSummary() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['dashboard-summary', user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () =>
      apiRequest('/dashboard/summary', {
        schema: dashboardSummarySchema,
      }),
  })
}

export function useCheckProjectName(name: string, enabled = true) {
  const trimmed = name.trim()
  return useQuery({
    queryKey: ['check-project-name', trimmed.toLowerCase()],
    enabled: enabled && trimmed.length >= 2,
    queryFn: () =>
      apiRequest(`/projects/check-name?name=${encodeURIComponent(trimmed)}`, {
        schema: checkNameResponseSchema,
      }),
    staleTime: 10_000,
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateProjectInput) =>
      apiRequest('/projects', {
        method: 'POST',
        body: input,
        schema: projectSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
    },
  })
}

export function useDuplicateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sourceProjectId, ...body }: DuplicateProjectInput) =>
      apiRequest(`/projects/${encodeURIComponent(sourceProjectId)}/duplicate`, {
        method: 'POST',
        body,
        schema: duplicateProjectResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
    },
  })
}
