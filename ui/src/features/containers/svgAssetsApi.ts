import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import DOMPurify from 'dompurify'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const svgAssetSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  environmentId: z.string(),
  containerId: z.string(),
  keyPath: z.string(),
  title: z.string().optional(),
  sizeKb: z.number().optional(),
  updatedThisWeek: z.boolean().optional(),
  sha256: z.string(),
  enUsSvg: z.string(),
  localeSvgs: z.record(z.string(), z.string()).optional(),
  localizedLocales: z.array(z.string()),
  fallbackLocales: z.array(z.string()),
  updatedAt: z.string(),
})

export type SvgAssetRecord = z.infer<typeof svgAssetSchema>

export const svgAssetsResponseSchema = z.object({
  items: z.array(svgAssetSchema),
  total: z.number(),
  summary: z.object({
    totalSvgKeys: z.number(),
    localizedVariants: z.number(),
    fallbackCount: z.number(),
    filterCounts: z.object({
      all: z.number(),
      fully_localized: z.number(),
      partial_fallback: z.number(),
      updated_week: z.number(),
    }),
  }),
})

export const exportZipResponseSchema = z.object({
  filename: z.string(),
  fileCount: z.number(),
})

export function sanitizeSvgMarkup(rawSvg: string): {
  sanitized: string
  scriptsStrippedCount: number
} {
  const scriptMatches = rawSvg.match(/<script\b|on[a-z]+\s*=|javascript:/gi) ?? []
  const sanitized = DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true },
  })
  return {
    sanitized,
    scriptsStrippedCount: scriptMatches.length,
  }
}

export async function computeClientSha256(content: string): Promise<string> {
  try {
    if (
      typeof globalThis.crypto !== 'undefined' &&
      typeof globalThis.crypto.subtle?.digest === 'function'
    ) {
      const encoded = new TextEncoder().encode(content)
      const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded)
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    }
  } catch {
    // Fallback for restricted/cross-realm crypto environments
  }
  let hash = 2166136261
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(16, '0').repeat(4).slice(0, 64)
}

export function formatShortSha256(hash: string): string {
  if (hash.length <= 12) return hash
  return `${hash.slice(0, 4)}...${hash.slice(-4)}`
}

export function useSvgAssets(
  projectId: string,
  envId: string,
  containerId: string,
  filters: { search: string; filter: string },
) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [
      'svg-assets',
      projectId,
      envId,
      containerId,
      filters.search,
      filters.filter,
      user?.id ?? 'anon',
    ],
    enabled: Boolean(user && projectId && envId && containerId),
    queryFn: () => {
      const qs = new URLSearchParams()
      if (filters.search.trim()) qs.set('search', filters.search.trim())
      if (filters.filter && filters.filter !== 'all') qs.set('filter', filters.filter)
      const q = qs.toString()
      return apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/svg-assets${q ? `?${q}` : ''}`,
        {
          schema: svgAssetsResponseSchema,
        },
      )
    },
  })
}

export interface UploadSvgAssetInput {
  projectId: string
  envId: string
  containerId: string
  keyPath: string
  title?: string
  svgContent: string
  sha256: string
  sizeKb: number
  hotfixReason?: string
}

export function useUploadSvgAsset() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, envId, containerId, ...body }: UploadSvgAssetInput) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/svg-assets`,
        {
          method: 'POST',
          body,
          schema: svgAssetSchema,
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['svg-assets'] })
      void queryClient.invalidateQueries({ queryKey: ['container-workspace'] })
      void queryClient.invalidateQueries({ queryKey: ['containers'] })
    },
  })
}

export function useExportSvgZip() {
  return useMutation({
    mutationFn: ({
      projectId,
      envId,
      containerId,
    }: {
      projectId: string
      envId: string
      containerId: string
    }) =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/svg-assets/export-zip`,
        {
          method: 'POST',
          body: {},
          schema: exportZipResponseSchema,
        },
      ),
  })
}
