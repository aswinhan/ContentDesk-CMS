import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const environmentSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  isActiveProduction: z.boolean(),
  isCloning: z.boolean().optional(),
  clonedFrom: z.string(),
  containerCount: z.number(),
  keyCount: z.number(),
  svgCount: z.number(),
  statusKind: z.enum(['active_prod', 'ready_release', 'active_dev', 'rollback_target']),
  statusLabel: z.string(),
  pendingChecksErrors: z.number(),
  updatedAt: z.string(),
})

export type EnvironmentRecord = z.infer<typeof environmentSchema>

export const checkEnvNameResponseSchema = z.object({
  available: z.boolean(),
  normalizedName: z.string(),
})

export const cloneEnvironmentResponseSchema = z.object({
  jobId: z.string(),
})

export interface CloneEnvironmentInput {
  projectId: string
  sourceEnvId?: string
  newName: string
  notes?: string
  copyContent: boolean
}

export interface ActivateProdInput {
  projectId: string
  envId: string
  reason: string
}

export function useProjectEnvironments(projectId: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['environments', projectId, user?.id ?? 'anon'],
    enabled: Boolean(user && projectId),
    queryFn: () =>
      apiRequest(`/projects/${encodeURIComponent(projectId)}/environments`, {
        schema: z.array(environmentSchema),
      }),
  })
}

export function useCheckEnvironmentName(projectId: string, name: string, enabled = true) {
  const trimmed = name.trim()
  return useQuery({
    queryKey: ['check-env-name', projectId, trimmed.toLowerCase()],
    enabled: enabled && Boolean(projectId) && trimmed.length >= 2,
    queryFn: () =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/environments/check-name?name=${encodeURIComponent(trimmed)}`,
        {
          schema: checkEnvNameResponseSchema,
        },
      ),
    staleTime: 10_000,
  })
}

export function useCloneEnvironment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, ...body }: CloneEnvironmentInput) =>
      apiRequest(`/projects/${encodeURIComponent(projectId)}/environments/clone`, {
        method: 'POST',
        body,
        schema: cloneEnvironmentResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['environments'] })
    },
  })
}

export function useActivateProdEnvironment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, envId, reason }: ActivateProdInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/environments/${encodeURIComponent(envId)}/activate-prod`,
        {
          method: 'POST',
          body: { reason },
          schema: environmentSchema,
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['environments'] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}
