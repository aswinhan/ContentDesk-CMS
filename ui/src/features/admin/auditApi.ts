import { useInfiniteQuery, useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const auditLogItemSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  actorName: z.string(),
  actorEmail: z.string(),
  actorType: z.enum(['Human', 'AI', 'API', 'System']),
  action: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  environmentName: z.string(),
  targetKey: z.string(),
  beforeValue: z.string(),
  afterValue: z.string(),
  sha256Hash: z.string(),
  hotfixReason: z.string().optional(),
})

export type AuditLogItem = z.infer<typeof auditLogItemSchema>

export const auditPageResponseSchema = z.object({
  items: z.array(auditLogItemSchema),
  nextCursor: z.number().nullable(),
  totalScopedCount: z.number(),
  scopeLabel: z.string(),
  isAdmin: z.boolean(),
  chainStatus: z.enum(['verified', 'tampered']),
  kpis: z.object({
    visibleEvents: z.number(),
    prodHotfixEvents: z.number(),
    aiRuns: z.number(),
    rbacSoftDeleteActions: z.number(),
  }),
})

export type AuditPageResponse = z.infer<typeof auditPageResponseSchema>

export const verifyAuditChainResponseSchema = z.object({
  verified: z.boolean(),
  checkedCount: z.number(),
  rootHash: z.string(),
  verifiedAt: z.string(),
})

export interface AuditQueryFilters {
  tab: 'all' | 'hotfixes' | 'ai' | 'rbac'
  projectId: string
  environmentName: string
  actorType: string
  search: string
}

export function useScopedAuditLogs(filters: AuditQueryFilters) {
  const { user } = useAuth()
  return useInfiniteQuery({
    queryKey: ['audit', 'scoped', user?.id ?? 'anon', filters],
    enabled: Boolean(user),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({
        tab: filters.tab,
        projectId: filters.projectId,
        environmentName: filters.environmentName,
        actorType: filters.actorType,
        search: filters.search,
        cursor: String(pageParam),
        limit: '8',
      })
      return apiRequest(`/admin/audit?${params.toString()}`, {
        schema: auditPageResponseSchema,
      })
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
}

export function useVerifyAuditChain() {
  return useMutation({
    mutationFn: () =>
      apiRequest('/admin/audit/verify', {
        method: 'POST',
        schema: verifyAuditChainResponseSchema,
      }),
  })
}
