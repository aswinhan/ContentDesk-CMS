import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const apiTokenSchema = z.object({
  id: z.string(),
  name: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  scopeType: z.enum(['production_alias', 'explicit_env']),
  scopeLabel: z.string(),
  accessMode: z.enum(['Read-Only', 'Read-Write']),
  maskedPreview: z.string(),
  lastUsed: z.string(),
  hitCount: z.number(),
  createdAt: z.string(),
})

export type ApiTokenRecord = z.infer<typeof apiTokenSchema>

export const webhookDeliverySchema = z.object({
  id: z.string(),
  event: z.string(),
  statusCode: z.number(),
  durationMs: z.number(),
  timestamp: z.string(),
  signaturePreview: z.string(),
  endpointUrl: z.string(),
})

export type WebhookDeliveryRecord = z.infer<typeof webhookDeliverySchema>

export const apiWebhooksDashboardSchema = z.object({
  summary: z.object({
    activeTokensCount: z.number(),
    monthlyHits: z.number(),
    deliveryRatePct: z.number(),
    lastAliasEvent: z.string(),
  }),
  tokens: z.array(apiTokenSchema),
  webhookConfig: z.object({
    endpointUrl: z.string(),
    maskedSecret: z.string(),
    events: z.array(z.string()),
  }),
  deliveries: z.array(webhookDeliverySchema),
  allowedHosts: z.array(z.string()),
})

export const provisionTokenResponseSchema = z.object({
  token: apiTokenSchema,
  plainTextToken: z.string(),
})

export const webhookConfigResponseSchema = z.object({
  endpointUrl: z.string(),
  maskedSecret: z.string(),
  events: z.array(z.string()),
})

export function useApiWebhooksData() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['api-webhooks', user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () =>
      apiRequest('/api-webhooks', {
        schema: apiWebhooksDashboardSchema,
      }),
  })
}

export function useProvisionToken() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      name: string
      projectId: string
      scopeType: 'production_alias' | 'explicit_env'
      envName?: string
      accessMode: 'Read-Only' | 'Read-Write'
    }) =>
      apiRequest('/api-webhooks/tokens', {
        method: 'POST',
        body: input,
        schema: provisionTokenResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['api-webhooks'] })
    },
  })
}

export function useRevokeToken() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (tokenId: string) =>
      apiRequest(`/api-webhooks/tokens/${encodeURIComponent(tokenId)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['api-webhooks'] })
    },
  })
}

export function useSaveWebhook() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { endpointUrl: string; events: string[] }) =>
      apiRequest('/api-webhooks/webhook', {
        method: 'PUT',
        body: input,
        schema: webhookConfigResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['api-webhooks'] })
    },
  })
}

export function usePingWebhook() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (endpointUrl: string) =>
      apiRequest('/api-webhooks/webhook/ping', {
        method: 'POST',
        body: { endpointUrl },
        schema: webhookDeliverySchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['api-webhooks'] })
    },
  })
}
