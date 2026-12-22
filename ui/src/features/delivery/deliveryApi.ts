import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { getInMemoryToken } from '@/core/api/httpClient'
import { mockStaticTextKeys, mockSvgAssets, mockTargetLocales12 } from '@/mocks/db'

export const deliveryTestRequestSchema = z.object({
  projectSlug: z.string(),
  containerSlug: z.string(),
  locale: z.string(),
  include: z.enum(['all', 'statictext', 'svgs']),
  format: z.enum(['detailed', 'flat']),
  simulateEtag304: z.boolean().optional(),
})

export type DeliveryTestRequest = z.infer<typeof deliveryTestRequestSchema>

export interface DeliveryTestResult {
  status: 200 | 304
  durationMs: number
  etag: string
  fallbackActive: boolean
  payload: unknown
}

export function useTestDeliveryEndpoint() {
  return useMutation({
    mutationFn: async (input: DeliveryTestRequest): Promise<DeliveryTestResult> => {
      const parsed = deliveryTestRequestSchema.parse(input)
      const qs = new URLSearchParams({
        locale: parsed.locale,
        format: parsed.format,
        include: parsed.include,
      })
      if (parsed.simulateEtag304) {
        qs.set('etag304', 'true')
      }

      const url = `/api/v1/delivery/projects/${encodeURIComponent(parsed.projectSlug)}/env/production/containers/${encodeURIComponent(parsed.containerSlug)}?${qs.toString()}`
      const headers: Record<string, string> = {
        Accept: 'application/json',
      }
      const token = getInMemoryToken()
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }
      if (parsed.simulateEtag304) {
        headers['If-None-Match'] = '"W/zelda-prod-v2-1964"'
      }

      const start = performance.now()
      const response = await fetch(url, { headers })
      const durationMs = Math.max(12, Math.round(performance.now() - start))
      const etag = response.headers.get('ETag') ?? '"W/zelda-prod-v2-1964"'

      if (response.status === 304) {
        return {
          status: 304,
          durationMs,
          etag,
          fallbackActive: false,
          payload: null,
        }
      }

      const json = (await response.json()) as Record<string, unknown>
      const meta = json.meta as { fallbackActive?: boolean } | undefined
      const fallbackActive =
        typeof meta?.fallbackActive === 'boolean'
          ? meta.fallbackActive
          : JSON.stringify(json).includes('"fallback":true')

      return {
        status: 200,
        durationMs,
        etag,
        fallbackActive,
        payload: json,
      }
    },
  })
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function buildWebJsonPayload(options: {
  projectId: string
  containerId: string
  locale: string
  applyFallback: boolean
  includeAiDrafts: boolean
}): Record<string, string> {
  const keys = mockStaticTextKeys.filter(
    (k) => k.projectId === options.projectId && k.containerId === options.containerId,
  )
  const sourceKeys =
    keys.length > 0
      ? keys
      : mockStaticTextKeys.filter((k) => k.projectId === options.projectId).slice(0, 8)

  const result: Record<string, string> = {}
  for (const key of sourceKeys) {
    const entry = options.locale === 'en-US' ? undefined : key.translations[options.locale]
    const isDraft = entry?.status === 'ai_draft'
    const usable =
      entry &&
      entry.value.trim().length > 0 &&
      entry.status !== 'missing' &&
      (options.includeAiDrafts || !isDraft)

    if (usable) {
      result[key.keyPath] = entry.value
    } else if (options.applyFallback || options.locale === 'en-US') {
      result[key.keyPath] = key.enUsValue
    }
  }
  return result
}

export function downloadWebJsonBundle(options: {
  projectId: string
  containerId: string
  containerSlug: string
  locale: string
  applyFallback: boolean
  includeAiDrafts: boolean
}): string {
  const payload = buildWebJsonPayload(options)
  const filename = `${options.containerSlug}_${options.locale}.json`
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  triggerBlobDownload(blob, filename)
  return filename
}

export function buildExcelRoundtripRows(options: {
  projectId: string
  containerId: string
  includeFallbackInExcel: boolean
  includeAiDrafts: boolean
}): string[][] {
  const locales = [...mockTargetLocales12]
  const header = ['Key', 'en_US', ...locales.map((l) => l.replace('-', '_'))]
  const keys = mockStaticTextKeys.filter(
    (k) => k.projectId === options.projectId && k.containerId === options.containerId,
  )
  const sourceKeys =
    keys.length > 0
      ? keys
      : mockStaticTextKeys.filter((k) => k.projectId === options.projectId).slice(0, 8)

  const rows = sourceKeys.map((key) => {
    const cells = locales.map((loc) => {
      const entry = key.translations[loc]
      const isDraft = entry?.status === 'ai_draft'
      const usable =
        entry &&
        entry.value.trim().length > 0 &&
        entry.status !== 'missing' &&
        (options.includeAiDrafts || !isDraft)
      if (usable) return entry.value
      // Strict domain rule: blanks stay empty by default unless includeFallbackInExcel is checked
      return options.includeFallbackInExcel ? key.enUsValue : ''
    })
    return [key.keyPath, key.enUsValue, ...cells]
  })

  return [header, ...rows]
}

export function downloadExcelRoundtrip(options: {
  projectId: string
  containerId: string
  containerSlug: string
  includeFallbackInExcel: boolean
  includeAiDrafts: boolean
}): string {
  const rows = buildExcelRoundtripRows(options)
  const escapeCsv = (val: string) =>
    val.includes(',') || val.includes('"') || val.includes('\n')
      ? `"${val.replace(/"/g, '""')}"`
      : val
  const csv = '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\r\n')
  const filename = `${options.containerSlug}_roundtrip.xlsx`
  const blob = new Blob([csv], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8',
  })
  triggerBlobDownload(blob, filename)
  return filename
}

export function buildSvgManifest(options: {
  projectId: string
  containerId: string
  containerSlug: string
}) {
  const svgs = mockSvgAssets.filter(
    (s) => s.projectId === options.projectId && s.containerId === options.containerId,
  )
  const sourceSvgs =
    svgs.length > 0
      ? svgs
      : mockSvgAssets.filter((s) => s.projectId === options.projectId).slice(0, 6)

  return {
    container: options.containerSlug,
    generatedAt: new Date().toISOString(),
    format: 'svg-only',
    assets: sourceSvgs.map((s) => ({
      keyPath: s.keyPath,
      sha256: s.sha256,
      localizedLocales: s.localizedLocales,
      fallbackLocales: s.fallbackLocales,
    })),
  }
}

export function downloadSvgBundle(options: {
  projectId: string
  containerId: string
  containerSlug: string
}): string {
  const manifest = buildSvgManifest(options)
  const filename = `${options.containerSlug}_svg_bundle.zip`
  const blob = new Blob([JSON.stringify(manifest, null, 2)], {
    type: 'application/zip',
  })
  triggerBlobDownload(blob, filename)
  return filename
}

export function downloadCompleteContainerPackage(options: {
  projectId: string
  containerId: string
  containerSlug: string
  locale: string
  applyFallback: boolean
  includeFallbackInExcel: boolean
  includeAiDrafts: boolean
}): string {
  const bundleManifest = {
    package: options.containerSlug,
    webJson: buildWebJsonPayload(options),
    excelRoundtripRows: buildExcelRoundtripRows(options),
    svgManifest: buildSvgManifest(options),
  }
  const filename = `${options.containerSlug}_complete_package.zip`
  const blob = new Blob([JSON.stringify(bundleManifest, null, 2)], {
    type: 'application/zip',
  })
  triggerBlobDownload(blob, filename)
  return filename
}
