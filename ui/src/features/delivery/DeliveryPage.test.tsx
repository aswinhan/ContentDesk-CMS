// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { setInMemoryToken } from '@/core/api/httpClient'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { ToastStack } from '@/design-system/primitives/ToastStack'
import { DeliveryPage } from '@/features/delivery/DeliveryPage'
import { buildExcelRoundtripRows } from '@/features/delivery/deliveryApi'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
  server.listen()
})

beforeEach(() => {
  mockDb.currentUserEmail = 'aswin.rajan@in.abb.com'
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  setInMemoryToken(null)
  useUiShellStore.setState({
    toasts: [],
    activeJobs: {},
    activeProjectId: 'proj-zelda',
    activeEnvironmentId: 'env-zelda-stage',
    theme: 'light',
  })
})

afterAll(() => {
  server.close()
})

function renderDelivery(path = '/delivery') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <Tooltip.Provider>
          <AuthProvider>
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route path="/delivery" element={<DeliveryPage />} />
                <Route
                  path="/api-webhooks"
                  element={<div data-testid="api-webhooks-route">API Keys</div>}
                />
              </Routes>
              <ToastStack />
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 11 — Delivery & File Exports', () => {
  it('blocks Viewer without Delivery.View permission via <RequirePermission>', async () => {
    const viewer = mockDb.users.find((u) => u.roleName === 'Viewer')
    if (viewer) {
      mockDb.currentUserEmail = viewer.email
    }
    renderDelivery()

    expect(await screen.findByText('Delivery & Exports Access Required')).toBeInTheDocument()
  })

  it('switches ?format=detailed vs ?format=flat, toggles ETag 304 demo, and copies cURL', async () => {
    renderDelivery()

    // Initial detailed payload with fallback active on ja-JP
    const jsonOutput = await screen.findByTestId('delivery-json-output')
    await waitFor(() => {
      expect(jsonOutput.textContent).toContain('"resolvedLocale": "en-US"')
      expect(jsonOutput.textContent).toContain('"fallback": true')
    })
    expect(screen.getByTestId('delivery-endpoint-url')).toHaveTextContent('format=detailed')

    // Switch to flat format
    fireEvent.click(screen.getByRole('button', { name: 'flat' }))
    expect(screen.getByTestId('delivery-endpoint-url')).toHaveTextContent('format=flat')
    await waitFor(() => {
      expect(jsonOutput.textContent).not.toContain('"resolvedLocale"')
      expect(jsonOutput.textContent).toContain('header.drive_commission.title')
    })

    // Toggle ETag 304 Cache Hit checkbox
    fireEvent.click(screen.getByLabelText(/Simulate ETag 304 Cache Hit/i))
    await waitFor(() => {
      expect(screen.getByTestId('delivery-status-badge')).toHaveTextContent('304 Not Modified')
    })

    // Copy cURL toast
    fireEvent.click(screen.getByRole('button', { name: /Copy cURL/i }))
    expect(await screen.findByText('cURL Command copied')).toBeInTheDocument()
  })

  it('enforces v1 offline export scope (NO iOS/Android/.resx/CDN) and keeps .xlsx targets blank by default', async () => {
    // Verify .xlsx blank-target default rule directly
    const defaultRows = buildExcelRoundtripRows({
      projectId: 'proj-zelda',
      containerId: 'ctr-drive-sizing',
      includeFallbackInExcel: false,
      includeAiDrafts: false,
    })
    const header = defaultRows[0]!
    const jaIndex = header.indexOf('ja_JP')
    expect(jaIndex).toBeGreaterThan(1)
    expect(defaultRows[1]![jaIndex]).toBe('')

    const fallbackRows = buildExcelRoundtripRows({
      projectId: 'proj-zelda',
      containerId: 'ctr-drive-sizing',
      includeFallbackInExcel: true,
      includeAiDrafts: false,
    })
    expect(fallbackRows[1]![jaIndex]).not.toBe('')

    // Verify UI has ONLY v1 exports and NO iOS/Android/.resx/CDN panels
    const createObjUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock')
    const revokeObjUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    renderDelivery()

    expect(await screen.findByText('Web Application Bundle (.json)')).toBeInTheDocument()
    expect(screen.getByText('Single-File Excel Roundtrip (.xlsx)')).toBeInTheDocument()
    expect(screen.getByText('Localized SVG Asset Pack (.zip)')).toBeInTheDocument()

    expect(screen.queryByText(/\.strings|\.xml|\.resx|Edge CDN/i)).not.toBeInTheDocument()

    const excelCheckbox = screen.getByRole('checkbox', {
      name: /Include en-US fallback text inside \.xlsx/i,
    })
    expect(excelCheckbox).not.toBeChecked()

    fireEvent.click(screen.getByText('Single-File Excel Roundtrip (.xlsx)'))
    expect(await screen.findByText('Export Package Ready')).toBeInTheDocument()

    createObjUrlSpy.mockRestore()
    revokeObjUrlSpy.mockRestore()
  })
})
