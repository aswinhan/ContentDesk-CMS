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
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { ContainerWorkspacePage } from '@/features/containers/ContainerWorkspacePage'

const server = setupServer(...handlers)

const initialSvgSnapshot = structuredClone(mockDb.svgAssets)
const initialContainersSnapshot = structuredClone(mockDb.containers)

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
  mockDb.containers.splice(
    0,
    mockDb.containers.length,
    ...structuredClone(initialContainersSnapshot),
  )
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

function renderSvgWorkspace(
  path = '/projects/proj-zelda/envs/env-zelda-stage/containers/ctr-motor-wiring?tab=svg',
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
                  path="/projects/:projectId/envs/:envId/containers/:containerId"
                  element={<ContainerWorkspacePage />}
                />
                <Route
                  path="/editor/svg"
                  element={<div data-testid="editor-svg">SVG Editor</div>}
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

describe('Screen 06B — Container Images (SVG Only)', () => {
  it('renders 4 SVG KPIs, 6 engineering schematics, Source-Edit Protection bar, and ZERO AI controls', async () => {
    renderSvgWorkspace()

    expect(await screen.findByText('diagram.wiring.three_phase_400v')).toBeInTheDocument()
    expect(screen.getByText('diagram.inverter.dc_bus_layout')).toBeInTheDocument()
    expect(screen.getByText('diagram.torque.speed_curve_pi')).toBeInTheDocument()
    expect(screen.getByText('diagram.cooling.rear_airflow')).toBeInTheDocument()
    expect(screen.getByText('diagram.safety.pe_grounding')).toBeInTheDocument()
    expect(screen.getByText('diagram.encoder.pinout_m12')).toBeInTheDocument()

    // 4 KPIs
    expect(screen.getAllByText('46').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('388')).toBeInTheDocument()
    expect(screen.getByText('164')).toBeInTheDocument()
    expect(screen.getByText('.SVG Only')).toBeInTheDocument()

    // Safeguard bar
    expect(screen.getByText(/Source-Edit Protection Active/i)).toBeInTheDocument()

    // STRICT RULE: ZERO AI Translate / Bulk AI buttons
    expect(screen.queryByRole('button', { name: /\bAI\b|AI Translate/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/Bulk AI/i)).not.toBeInTheDocument()
  })

  it('rejects .png upload immediately and accepts valid .svg with DOMPurify sanitization + SHA-256', async () => {
    renderSvgWorkspace()
    await screen.findByText('diagram.wiring.three_phase_400v')

    fireEvent.click(screen.getByRole('button', { name: /Upload SVG Key/i }))
    expect(await screen.findByRole('heading', { name: /Upload SVG Key/i })).toBeInTheDocument()

    const fileInput = screen.getByLabelText('Select .svg file') as HTMLInputElement

    // 1. Reject PNG
    const pngFile = new File(['png-bytes'], 'motor-diagram.png', { type: 'image/png' })
    fireEvent.change(fileInput, { target: { files: [pngFile] } })

    expect(
      await screen.findByText(/Only .svg vector files are accepted/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Save SVG Key/i })).toBeDisabled()

    // 2. Accept SVG with script tag -> DOMPurify strips script + computes SHA-256
    const dirtySvg =
      '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><circle cx="50" cy="50" r="20"/></svg>'
    const svgFile = new File([dirtySvg], 'brake-chopper.svg', { type: 'image/svg+xml' })
    Object.defineProperty(svgFile, 'text', {
      value: async () => dirtySvg,
    })
    fireEvent.change(fileInput, { target: { files: [svgFile] } })

    expect(await screen.findByText(/✓ Sanitized/i)).toBeInTheDocument()
    expect(screen.getByDisplayValue('diagram.custom.brake_chopper')).toBeInTheDocument()

    const saveBtn = screen.getByRole('button', { name: /Save SVG Key/i })
    expect(saveBtn).toBeEnabled()
    fireEvent.click(saveBtn)

    expect(
      await screen.findByRole('heading', { name: 'diagram.custom.brake_chopper' }),
    ).toBeInTheDocument()
  })

  it('copies SHA-256 with toast, switches Preview Locale to show en-US Fallback, opens Zoom modal, and toggles Grid/List', async () => {
    renderSvgWorkspace()
    await screen.findByText('diagram.wiring.three_phase_400v')

    // Copy SHA-256
    fireEvent.click(
      screen.getByRole('button', { name: 'Copy SHA-256 for diagram.wiring.three_phase_400v' }),
    )
    await waitFor(() => {
      const toasts = useUiShellStore.getState().toasts
      expect(toasts.some((t) => t.title === 'SHA-256 copied')).toBe(true)
    })

    // Preview Locale -> ja-JP shows en-US Fallback badges on assets without ja-JP
    fireEvent.click(screen.getByRole('button', { name: 'Preview Locale' }))
    fireEvent.click(await screen.findByRole('button', { name: 'ja-JP' }))
    expect((await screen.findAllByText('en-US Fallback')).length).toBeGreaterThanOrEqual(1)

    // Zoom modal
    fireEvent.click(screen.getByRole('button', { name: 'Zoom diagram.wiring.three_phase_400v' }))
    expect(
      await screen.findByRole('button', { name: /Manage Locales/i }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Grid <-> List view switch
    const listBtn = screen.getByRole('button', { name: 'List view' })
    fireEvent.click(listBtn)
    expect(await screen.findByTestId('svg-gallery-list')).toBeInTheDocument()
  })
})
