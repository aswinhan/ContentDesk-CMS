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

const initialStaticTextSnapshot = structuredClone(mockDb.staticTextKeys)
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
  mockDb.staticTextKeys.splice(
    0,
    mockDb.staticTextKeys.length,
    ...structuredClone(initialStaticTextSnapshot),
  )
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

function renderWorkspace(
  path = '/projects/proj-zelda/envs/env-zelda-prod-v2/containers/ctr-drive-sizing?tab=text',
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
                  path="/editor/statictext"
                  element={<div data-testid="editor-statictext">Split Editor</div>}
                />
                <Route
                  path="/editor/svg"
                  element={<div data-testid="editor-svg">SVG Editor</div>}
                />
                <Route
                  path="/admin/audit"
                  element={<div data-testid="audit-route">Audit</div>}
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

describe('ContainerWorkspacePage (Screen 06A — StaticText)', () => {
  it('shows LiveHotfixBanner on prod-v2 and hides it when switching to stage', async () => {
    renderWorkspace('/projects/proj-zelda/envs/env-zelda-prod-v2/containers/ctr-drive-sizing')

    expect(
      await screen.findByRole('heading', { name: 'drive-sizing-wizard' }),
    ).toBeInTheDocument()

    // Hotfix banner visible on prod-v2
    expect(
      screen.getByText(/Admin\/Manager Emergency Hotfix Mode Active/i),
    ).toBeInTheDocument()

    // 4 KPIs visible
    expect(screen.getAllByText('512').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('91.8%')).toBeInTheDocument()
    expect(screen.getAllByText('34').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('18')).toBeInTheDocument()

    // Protected tokens rendered
    expect((await screen.findAllByText('wizard.torque.formula_hint')).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('λ').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('2π').length).toBeGreaterThanOrEqual(1)

    // Click Switch to stage -> navigates to stage and hides hotfix banner
    fireEvent.click(screen.getByRole('button', { name: /Switch to stage/i }))
    await waitFor(() => {
      expect(
        screen.queryByText(/Admin\/Manager Emergency Hotfix Mode Active/i),
      ).not.toBeInTheDocument()
    })
  })

  it('reveals floating bulk selection bar on multi-select and opens Batch AI modal without model dropdown', async () => {
    renderWorkspace('/projects/proj-zelda/envs/env-zelda-stage/containers/ctr-drive-sizing')
    await screen.findAllByText('wizard.torque.formula_hint')

    expect(screen.queryByRole('region', { name: 'Bulk selection actions' })).not.toBeInTheDocument()

    const checkboxes = screen.getAllByRole('checkbox', { name: /Select wizard\./i })
    fireEvent.click(checkboxes[0]!)
    fireEvent.click(checkboxes[1]!)

    const bulkBar = await screen.findByRole('region', { name: 'Bulk selection actions' })
    expect(bulkBar).toBeInTheDocument()
    expect(bulkBar).toHaveTextContent('2 keys selected')

    fireEvent.click(screen.getByRole('button', { name: /AI Translate Selected/i }))
    expect(await screen.findByRole('heading', { name: 'Bulk AI Translate' })).toBeInTheDocument()
    // Domain Hard Rule: NO AI model/provider dropdown outside Admin Screen 13
    expect(screen.queryByLabelText(/AI Model|Provider/i)).not.toBeInTheDocument()
  })

  it('toggles table columns via Columns visibility Radix Popover', async () => {
    renderWorkspace('/projects/proj-zelda/envs/env-zelda-stage/containers/ctr-drive-sizing')
    await screen.findAllByText('wizard.torque.formula_hint')

    expect(screen.getByRole('columnheader', { name: 'Protected Tokens' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Toggle table columns/i }))
    const protectedToggle = await screen.findByRole('menuitemcheckbox', {
      name: 'Protected Tokens',
    })
    fireEvent.click(protectedToggle)

    await waitFor(() => {
      expect(
        screen.queryByRole('columnheader', { name: 'Protected Tokens' }),
      ).not.toBeInTheDocument()
    })
  })

  it('enforces mandatory reason on Soft Delete and optimistically removes key with audited toast', async () => {
    renderWorkspace('/projects/proj-zelda/envs/env-zelda-stage/containers/ctr-drive-sizing')
    await screen.findAllByText('wizard.torque.formula_hint')

    const deleteButtons = screen.getAllByRole('button', {
      name: 'Soft Delete wizard.torque.formula_hint',
    })
    fireEvent.click(deleteButtons[0]!)

    expect(
      await screen.findByRole('heading', { name: 'Soft Delete StaticText Key' }),
    ).toBeInTheDocument()

    const confirmBtn = screen.getByRole('button', { name: /Confirm Soft Delete/i })
    expect(confirmBtn).toBeDisabled()

    const reasonInput = screen.getByLabelText(/Audit Reason/i)
    fireEvent.change(reasonInput, { target: { value: 'Replaced by v3 formula key' } })
    expect(confirmBtn).toBeEnabled()

    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(screen.queryByText('wizard.torque.formula_hint')).not.toBeInTheDocument()
    })

    const toasts = useUiShellStore.getState().toasts
    expect(toasts.some((t) => t.title.includes('soft-deleted & audited'))).toBe(true)
  })

  it('switches cleanly between StaticText and Images — SVG Only tabs', async () => {
    renderWorkspace('/projects/proj-zelda/envs/env-zelda-stage/containers/ctr-drive-sizing')
    await screen.findAllByText('wizard.torque.formula_hint')

    const svgTab = screen.getByRole('tab', { name: /Images — SVG Only/i })
    fireEvent.mouseDown(svgTab)
    fireEvent.click(svgTab)

    expect(
      await screen.findByText('diagram.wiring.three_phase_400v', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByText('.SVG Only')).toBeInTheDocument()
  })

  it('renders Mobile Key Cards with >=44px tap targets for 390px viewports', async () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 390 })
    renderWorkspace('/projects/proj-zelda/envs/env-zelda-stage/containers/ctr-drive-sizing')
    await screen.findAllByText('wizard.torque.formula_hint')

    const mobileCards = screen.getByTestId('mobile-key-cards')
    expect(mobileCards).toBeInTheDocument()
    const mobileEditBtns = screen.getAllByRole('button', { name: 'Edit wizard.torque.formula_hint' })
    expect(mobileEditBtns.some((btn) => btn.className.includes('min-h-[44px]'))).toBe(true)
  })
})
