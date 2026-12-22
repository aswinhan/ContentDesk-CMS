import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const aiProviderEnum = z.enum([
  'Azure OpenAI Enterprise',
  'OpenAI',
  'Google Gemini',
  'Ollama Local',
])

export const aiRegisterToneEnum = z.enum([
  'Technical / Standard',
  'Industrial Safety & Compliance',
  'UI Microcopy (Concise)',
])

export const aiConfigSchema = z.object({
  provider: aiProviderEnum,
  modelDeployment: z.string(),
  endpointUrl: z.string(),
  maskedApiKey: z.string(),
  rawApiKey: z.string(),
  temperature: z.string(),
  registerTone: aiRegisterToneEnum,
  strictSymbolLock: z.boolean(),
  mandatoryLqaGate: z.boolean(),
  excludeSvgFromAi: z.boolean(),
  connectionStatus: z.enum(['Connected', 'Degraded', 'Disconnected']),
  latencyMs: z.number(),
  lastTestedAt: z.string(),
})

export type AiConfig = z.infer<typeof aiConfigSchema>
export type AiProviderOption = z.infer<typeof aiProviderEnum>
export type AiRegisterToneOption = z.infer<typeof aiRegisterToneEnum>

export const masterLocaleSchema = z.object({
  code: z.string(),
  name: z.string(),
  fallbackChain: z.array(z.string()),
  isBase: z.boolean(),
  isActive: z.boolean(),
})

export type MasterLocale = z.infer<typeof masterLocaleSchema>

export const allowedDomainSchema = z.object({
  id: z.string(),
  domain: z.string(),
  description: z.string(),
  isDefault: z.boolean(),
  active: z.boolean(),
  addedAt: z.string(),
})

export type AllowedDomain = z.infer<typeof allowedDomainSchema>

export const masterDataResponseSchema = z.object({
  aiConfig: aiConfigSchema,
  locales: z.array(masterLocaleSchema),
  allowedDomains: z.array(allowedDomainSchema),
  allowedWebhookHosts: z.array(z.string()),
})

export type MasterDataResponse = z.infer<typeof masterDataResponseSchema>

export const testConnectionResponseSchema = z.object({
  ok: z.boolean(),
  provider: z.string(),
  endpointUrl: z.string(),
  latencyMs: z.number(),
  testedAt: z.string(),
})

export const webhookHostsResponseSchema = z.object({
  allowedWebhookHosts: z.array(z.string()),
})

export function useMasterData() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['admin', 'master-data', user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () =>
      apiRequest('/admin/master-data', {
        schema: masterDataResponseSchema,
      }),
  })
}

export function useSaveAiConfig() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Partial<AiConfig>) =>
      apiRequest('/admin/master-data/ai', {
        method: 'PUT',
        body: input,
        schema: aiConfigSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'master-data'] })
    },
  })
}

export function useTestAiConnection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { provider: string; endpointUrl: string }) =>
      apiRequest('/admin/master-data/ai/test', {
        method: 'POST',
        body: input,
        schema: testConnectionResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'master-data'] })
    },
  })
}

export function useAddLocale() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { code: string; name: string; fallbackChain: string[] }) =>
      apiRequest('/admin/master-data/locales', {
        method: 'POST',
        body: input,
        schema: masterLocaleSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'master-data'] })
    },
  })
}

export function useUpdateLocale() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      code,
      isActive,
      fallbackChain,
    }: {
      code: string
      isActive?: boolean
      fallbackChain?: string[]
    }) =>
      apiRequest(`/admin/master-data/locales/${encodeURIComponent(code)}`, {
        method: 'PATCH',
        body: { isActive, fallbackChain },
        schema: masterLocaleSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'master-data'] })
    },
  })
}

export function useAddAllowedDomain() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { domain: string; description?: string }) =>
      apiRequest('/admin/master-data/domains', {
        method: 'POST',
        body: input,
        schema: allowedDomainSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'master-data'] })
    },
  })
}

export function useRemoveAllowedDomain() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/master-data/domains/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'master-data'] })
    },
  })
}

export function useAddWebhookHost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (host: string) =>
      apiRequest('/admin/master-data/webhook-hosts', {
        method: 'POST',
        body: { host },
        schema: webhookHostsResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'master-data'] })
      void queryClient.invalidateQueries({ queryKey: ['api-webhooks'] })
    },
  })
}

export function useRemoveWebhookHost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (host: string) =>
      apiRequest(`/admin/master-data/webhook-hosts/${encodeURIComponent(host)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'master-data'] })
      void queryClient.invalidateQueries({ queryKey: ['api-webhooks'] })
    },
  })
}
