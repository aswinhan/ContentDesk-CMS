// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { setInMemoryToken } from '@/core/api/httpClient'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { SvgLocaleManagerPage } from '@/features/editors/SvgLocaleManagerPage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

const initialSvgSnapshot = structuredClone(mockDb.svgAssets)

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
  mockDb.svgAssets.splice(0, mockDb.svgAssets.length, ...structuredClone(initialSvgSnapshot))
  mockDb.jobs.clear()
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  setInMemoryToken(null)
  useUiShellStore.setState({
    toasts: [],
    activeJobs: {},
    theme: 'light',
  })
})

afterAll(() => {
  server.close()
})

function renderSvgManager(
  path = '/projects/proj-zelda/envs/env-zelda-stage/containers/ctr-motor-wiring/svgs/svg-wiring-3phase',
) {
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
                <Route
                  path="/projects/:projectId/envs/:envId/containers/:containerId/svgs/:keyId"
                  element={<SvgLocaleManagerPage />}
                />
                <Route
                  path="/projects/:projectId/envs/:envId/containers/:containerId"
                  element={<div data-testid="container-workspace">Container Workspace</div>}
                />
                <Route path="/" element={<div data-testid="dashboard-route">Dashboard</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 07B — Images (SVG Only) Locale Manager & Visual Preview Modal', () => {
  it('renders en-US base, localized dropzones, fallback cards, and ZERO AI buttons', async () => {
    renderSvgManager()

    expect((await screen.findAllByText('diagram.wiring.three_phase_400v')).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Localized target SVGs protected from overwrite')).toBeInTheDocument()
    expect(screen.getByText('Uploaded 14.2 KB')).toBeInTheDocument()
    expect(screen.getByText('Uploaded 14.8 KB')).toBeInTheDocument()
    expect(screen.getAllByText('en-US Fallback Active').length).toBeGreaterThanOrEqual(2)
    expect(
      screen.getByText(/Manual SVG upload only • AI translation disabled for images/i),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /\bAI\b|AI Translate/i })).not.toBeInTheDocument()
  })

  it('rejects drag-and-drop PNG files immediately with alert and toast', async () => {
    renderSvgManager()
    await screen.findByTestId('locale-dropzone-ja-JP')

    const jaZone = screen.getByTestId('locale-dropzone-ja-JP')
    const pngFile = new File(['png-bytes'], 'diagram.png', { type: 'image/png' })
    fireEvent.drop(jaZone, {
      dataTransfer: { files: [pngFile] },
    })

    expect(
      await screen.findByText(/Only \.svg files are allowed/i),
    ).toBeInTheDocument()

    const toasts = useUiShellStore.getState().toasts
    expect(toasts.some((t) => t.title.includes('Invalid file format'))).toBe(true)
  })

  it('replaces en-US base SVG while keeping localized de-DE SVG untouched', async () => {
    renderSvgManager()
    await screen.findByTestId('base-enus-svg-preview')

    const newBaseSvg =
      '<svg viewBox="0 0 260 140" xmlns="http://www.w3.org/2000/svg"><text x="16" y="40">NEW EN-US BASE</text></svg>'
    const baseFile = new File([newBaseSvg], 'new-base.svg', { type: 'image/svg+xml' })
    Object.defineProperty(baseFile, 'text', { value: async () => newBaseSvg })

    const baseInput = screen.getByLabelText('Replace en-US SVG file') as HTMLInputElement
    fireEvent.change(baseInput, { target: { files: [baseFile] } })

    await waitFor(() => {
      expect(screen.getByTestId('base-enus-svg-preview')).toHaveTextContent('NEW EN-US BASE')
    })

    // de-DE localized SVG remains intact!
    expect(screen.getByTestId('locale-dropzone-de-DE')).toHaveTextContent('L1/L2/L3 Netz')
  })

  it('opens Visual Preview & Comparison Modal with zoom, backdrop, and Side-by-Side / Single View toggles', async () => {
    renderSvgManager()
    await screen.findByTestId('base-enus-svg-preview')

    fireEvent.click(screen.getByRole('button', { name: /Inline Visual Preview & Compare/i }))

    expect(await screen.findByTestId('preview-well-enus')).toBeInTheDocument()
    expect(screen.getByTestId('preview-well-target')).toBeInTheDocument()
    expect(screen.getByTestId('preview-well-enus')).toHaveTextContent('L1/L2/L3 Supply')
    expect(screen.getByTestId('preview-well-target')).toHaveTextContent('L1/L2/L3 Netz')

    // Zoom in -> 125%, Fit -> 100%
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(screen.getByTestId('svg-zoom-pct')).toHaveTextContent('125%')
    fireEvent.click(screen.getByRole('button', { name: 'Fit' }))
    expect(screen.getByTestId('svg-zoom-pct')).toHaveTextContent('100%')

    // Backdrop toggle -> Dark Grid -> Checkerboard
    fireEvent.click(screen.getByRole('button', { name: 'Dark Grid' }))
    expect(screen.getByTestId('preview-well-enus')).toHaveAttribute('data-backdrop', 'dark-grid')
    fireEvent.click(screen.getByRole('button', { name: 'Checkerboard' }))
    expect(screen.getByTestId('preview-well-enus')).toHaveAttribute(
      'data-backdrop',
      'checkerboard',
    )

    // Single View hides en-US well
    fireEvent.click(screen.getByRole('button', { name: 'Single View' }))
    expect(screen.queryByTestId('preview-well-enus')).not.toBeInTheDocument()
    expect(screen.getByTestId('preview-well-target')).toBeInTheDocument()
  })
})
