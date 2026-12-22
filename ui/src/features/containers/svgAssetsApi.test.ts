// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  sanitizeSvgMarkup,
  svgAssetSchema,
  svgAssetsResponseSchema,
} from '@/features/containers/svgAssetsApi'

describe('sanitizeSvgMarkup & Zod v4 SVG schemas', () => {
  it('strips <script> tags and onerror event handlers via DOMPurify', () => {
    const dirtySvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><script>alert(1)</script><circle cx="12" cy="12" r="10" onerror="alert(2)" fill="currentColor" /></svg>'

    const { sanitized, scriptsStrippedCount } = sanitizeSvgMarkup(dirtySvg)

    expect(scriptsStrippedCount).toBeGreaterThanOrEqual(2)
    expect(sanitized.toLowerCase()).not.toContain('<script')
    expect(sanitized.toLowerCase()).not.toContain('onerror')
    expect(sanitized).toContain('<circle')
  })

  it('validates SVG asset records and response payloads with Zod v4', () => {
    const validAsset = {
      id: 'svg-1',
      projectId: 'proj-zelda',
      environmentId: 'env-zelda-stage',
      containerId: 'ctr-drive-sizing',
      keyPath: 'diagram.motor.wiring',
      sha256: 'a'.repeat(64),
      enUsSvg: '<svg viewBox="0 0 10 10"></svg>',
      localizedLocales: ['en-US', 'de-DE'],
      fallbackLocales: ['fr-FR'],
      updatedAt: '2026-12-18T10:00:00Z',
    }

    expect(() => svgAssetSchema.parse(validAsset)).not.toThrow()
    expect(() =>
      svgAssetsResponseSchema.parse({
        items: [validAsset],
        total: 1,
        summary: {
          totalSvgKeys: 1,
          localizedVariants: 2,
          fallbackCount: 1,
          filterCounts: {
            all: 1,
            fully_localized: 0,
            partial_fallback: 1,
            updated_week: 1,
          },
        },
      }),
    ).not.toThrow()

    expect(() => svgAssetSchema.parse({ id: 123 })).toThrow()
  })
})
