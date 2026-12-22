import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'
import { svgAssetSchema } from '@/features/containers/svgAssetsApi'

export const svgLocaleMetaSchema = z.object({
  sizeKb: z.number(),
  uploadedBy: z.string(),
  updatedAt: z.string(),
})

export const svgDetailResponseSchema = z.object({
  asset: svgAssetSchema,
  targetLocales: z.array(z.string()),
  localeMeta: z.record(z.string(), svgLocaleMetaSchema),
})

export type SvgDetailData = z.infer<typeof svgDetailResponseSchema>

export const svgMutationResponseSchema = z.object({
  asset: svgAssetSchema,
  auditHash: z.string(),
})

export function useSvgDetail(
  projectId: string,
  envId: string,
  containerId: string,
  keyId: string,
) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['svg-detail', projectId, envId, containerId, keyId, user?.id ?? 'anon'],
    enabled: Boolean(user && projectId && envId && containerId && keyId),
    queryFn: () =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/svgs/${encodeURIComponent(keyId)}`,
        {
          schema: svgDetailResponseSchema,
        },
      ),
  })
}

export interface ReplaceBaseSvgInput {
  projectId: string
  envId: string
  containerId: string
  keyId: string
  title?: string
  svgContent?: string
  sha256?: string
  sizeKb?: number
  hotfixReason?: string
}

export function useReplaceBaseSvg() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, envId, containerId, keyId, ...body }: ReplaceBaseSvgInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/svgs/${encodeURIComponent(keyId)}/base`,
        {
          method: 'PUT',
          body,
          schema: svgMutationResponseSchema,
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['svg-detail'] })
      void queryClient.invalidateQueries({ queryKey: ['svg-assets'] })
    },
  })
}

export interface UploadLocaleSvgInput {
  projectId: string
  envId: string
  containerId: string
  keyId: string
  locale: string
  svgContent: string
  sha256: string
  sizeKb: number
  hotfixReason?: string
}

export function useUploadLocaleSvg() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      projectId,
      envId,
      containerId,
      keyId,
      locale,
      ...body
    }: UploadLocaleSvgInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/svgs/${encodeURIComponent(keyId)}/locales/${encodeURIComponent(locale)}`,
        {
          method: 'PUT',
          body,
          schema: svgMutationResponseSchema,
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['svg-detail'] })
      void queryClient.invalidateQueries({ queryKey: ['svg-assets'] })
    },
  })
}
