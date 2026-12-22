import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const containerSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  environmentId: z.string().optional(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  staticTextCount: z.number(),
  svgCount: z.number(),
  pendingLqa: z.number(),
  completionPct: z.number(),
  segmentBreakdown: z.object({
    publishedPct: z.number(),
    reviewPct: z.number(),
    fallbackPct: z.number(),
  }),
  slotColor: z.enum(['sky', 'mint', 'peach', 'cream']),
  focusType: z.enum(['statictext', 'svg']),
  updatedAt: z.string(),
})

export type ContainerRecord = z.infer<typeof containerSchema>

export const checkContainerNameSchema = z.object({
  available: z.boolean(),
  normalizedSlug: z.string(),
})

export const duplicateContainerResponseSchema = z.object({
  jobId: z.string(),
})

export interface CreateContainerInput {
  projectId: string
  envId: string
  name: string
  description: string
  focusType?: 'statictext' | 'svg'
}

export interface DuplicateContainerInput {
  projectId: string
  envId: string
  sourceContainerId: string
  name: string
  description: string
}

export function useEnvContainers(projectId: string, envId: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['containers', projectId, envId, user?.id ?? 'anon'],
    enabled: Boolean(user && projectId && envId),
    queryFn: () =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers`,
        {
          schema: z.array(containerSchema),
        },
      ),
  })
}

export function useCheckContainerName(
  projectId: string,
  envId: string,
  name: string,
  enabled = true,
) {
  const trimmed = name.trim()
  return useQuery({
    queryKey: ['check-container-name', projectId, envId, trimmed.toLowerCase()],
    enabled: enabled && Boolean(projectId && envId) && trimmed.length >= 2,
    queryFn: () =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/check-name?name=${encodeURIComponent(trimmed)}`,
        {
          schema: checkContainerNameSchema,
        },
      ),
    staleTime: 10_000,
  })
}

export function useCreateContainer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, envId, ...body }: CreateContainerInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers`,
        {
          method: 'POST',
          body,
          schema: containerSchema,
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['containers'] })
    },
  })
}

export function useDuplicateContainer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, envId, sourceContainerId, ...body }: DuplicateContainerInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(sourceContainerId)}/duplicate`,
        {
          method: 'POST',
          body,
          schema: duplicateContainerResponseSchema,
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['containers'] })
    },
  })
}
