import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'
import {
  contentStatusSchema,
  staticTextKeySchema,
} from '@/features/containers/staticTextApi'

export const staticTextVersionSchema = z.object({
  version: z.number(),
  timestamp: z.string(),
  actor: z.string(),
  status: contentStatusSchema,
  reason: z.string(),
  enUsValue: z.string(),
})

export type StaticTextVersionRecord = z.infer<typeof staticTextVersionSchema>

export const staticTextDetailSchema = z.object({
  key: staticTextKeySchema.extend({
    translatorNotes: z.string().optional(),
    formatMode: z.enum(['plain', 'richtext']).optional(),
  }),
  targetLocales: z.array(z.string()),
  history: z.array(staticTextVersionSchema),
  forbiddenTerms: z.array(z.string()),
})

export type StaticTextDetailData = z.infer<typeof staticTextDetailSchema>

export const checkKeyResponseSchema = z.object({
  available: z.boolean(),
})

export const saveStaticTextResponseSchema = z.object({
  key: staticTextKeySchema,
  auditHash: z.string(),
})

export function useStaticTextDetail(
  projectId: string,
  envId: string,
  containerId: string,
  keyId: string,
) {
  const { user } = useAuth()
  const isNew = keyId === 'new'
  return useQuery({
    queryKey: ['static-text-detail', projectId, envId, containerId, keyId, user?.id ?? 'anon'],
    enabled: Boolean(user && projectId && envId && containerId && keyId && !isNew),
    queryFn: () =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/static-texts/${encodeURIComponent(keyId)}`,
        {
          schema: staticTextDetailSchema,
        },
      ),
  })
}

export function useCheckStaticTextKey(
  projectId: string,
  envId: string,
  containerId: string,
  keyPath: string,
  enabled: boolean,
) {
  const trimmed = keyPath.trim()
  return useQuery({
    queryKey: ['check-static-text-key', projectId, envId, containerId, trimmed.toLowerCase()],
    enabled: enabled && Boolean(projectId && envId && containerId) && trimmed.length >= 3,
    queryFn: () =>
      apiRequest(
        `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/static-texts/check-key?keyPath=${encodeURIComponent(trimmed)}`,
        {
          schema: checkKeyResponseSchema,
        },
      ),
    staleTime: 10_000,
  })
}

export interface SaveStaticTextInput {
  projectId: string
  envId: string
  containerId: string
  keyId: string // 'new' or existing ID
  keyPath: string
  enUsValue: string
  translatorNotes: string
  formatMode: 'plain' | 'richtext'
  maxLength: number
  translations: Record<
    string,
    {
      locale: string
      value: string
      status: z.infer<typeof contentStatusSchema>
      lqaConfidence?: number
    }
  >
  sendToLqa: boolean
  hotfixReason?: string
}

export function useSaveStaticTextKey() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, envId, containerId, keyId, ...body }: SaveStaticTextInput) => {
      const basePath = `/projects/${encodeURIComponent(projectId)}/envs/${encodeURIComponent(envId)}/containers/${encodeURIComponent(containerId)}/static-texts`
      if (keyId === 'new') {
        return apiRequest(basePath, {
          method: 'POST',
          body,
          schema: saveStaticTextResponseSchema,
        })
      }
      return apiRequest(`${basePath}/${encodeURIComponent(keyId)}`, {
        method: 'PUT',
        body,
        schema: saveStaticTextResponseSchema,
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['static-text-detail'] })
      void queryClient.invalidateQueries({ queryKey: ['static-text'] })
      void queryClient.invalidateQueries({ queryKey: ['container-workspace'] })
      void queryClient.invalidateQueries({ queryKey: ['containers'] })
    },
  })
}

/**
 * Restores missing protected symbols (λ, π, Ω, Δ, etc.) and placeholders from en-US source
 * and replaces spelled-out symbol names like "lambda" / "2pi".
 */
export function applySafeQaFix(sourceText: string, targetText: string): string {
  let fixed = targetText
    .replace(/\blambda\b/gi, 'λ')
    .replace(/\b2pi\b/gi, '2π')
    .replace(/\bpi\b/gi, 'π')
    .replace(/\bomega\b/gi, 'Ω')

  const protectedSymbols = ['π', 'λ', 'Ω', 'Δ', '±', '≤', '≥', '°']
  for (const sym of protectedSymbols) {
    if (sourceText.includes(sym) && !fixed.includes(sym)) {
      fixed = `${fixed.trim()} ${sym}`
    }
  }

  const placeholders = sourceText.match(/\{\{[^}]+\}\}|\{[a-zA-Z0-9_.-]+\}|%[sdif]/g) ?? []
  for (const ph of placeholders) {
    if (!fixed.includes(ph)) {
      fixed = `${fixed.trim()} ${ph}`
    }
  }

  return fixed.trim()
}
