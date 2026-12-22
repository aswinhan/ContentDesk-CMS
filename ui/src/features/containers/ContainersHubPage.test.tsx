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
import { ContainersHubPage } from '@/features/containers/ContainersHubPage'

const server = setupServer(...handlers)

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
    createContainerModalOpen: false,
    theme: 'light',
  })
})

afterAll(() => {
  server.close()
})

function renderContainers(path = '/projects/proj-zelda/envs/env-zelda-stage/containers') {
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
                  path="/projects/:projectId/envs/:envId/containers"
                  element={<ContainersHubPage />}
                />
                <Route
                  path="/containers/statictext"
                  element={<div data-testid="statictext-route">StaticText</div>}
                />
                <Route
                  path="/containers/svg"
                  element={<div data-testid="svg-route">SVG Assets</div>}
                />
                <Route
                  path="/excel-import"
                  element={<div data-testid="excel-route">Excel</div>}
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

describe('ContainersHubPage (Screen 05)', () => {
  it('renders 6 Zelda containers, 4 KPIs, and LiveHotfixBanner on Active Production', async () => {
    renderContainers('/projects/proj-zelda/envs/env-zelda-prod-v2/containers')

    expect(await screen.findByRole('heading', { name: 'dashboard-ui' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'drive-sizing-wizard' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'motor-wiring-diagrams' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'checkout-and-quotes' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'error-and-diagnostics' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'email-notifications' })).toBeInTheDocument()

    expect(screen.getByText('1,864')).toBeInTheDocument()
    expect(screen.getByText('126')).toBeInTheDocument()
    expect(screen.getByText('48')).toBeInTheDocument()
    expect(screen.getByText(/Live Production/i)).toBeInTheDocument()
  })

  it('blocks out-of-scope environment via <RequireScope env> for Dev (John)', async () => {
    mockDb.currentUserEmail = 'john.doe@in.abb.com'
    renderContainers('/projects/proj-zelda/envs/env-zelda-prod-v2/containers')

    expect(await screen.findByText('Environment Outside Your RBAC Scope')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'dashboard-ui' })).not.toBeInTheDocument()
  })

  it('toggles Grid/List view and shows EmptyStateCard when search matches nothing', async () => {
    renderContainers()
    await screen.findByRole('heading', { name: 'dashboard-ui' })

    const listBtn = screen.getByRole('button', { name: 'List view' })
    fireEvent.click(listBtn)
    expect(listBtn).toHaveAttribute('aria-pressed', 'true')

    const searchInput = screen.getByPlaceholderText('Filter containers...')
    fireEvent.change(searchInput, { target: { value: 'nonexistent-xyz' } })
    expect(await screen.findByText('No matching containers')).toBeInTheDocument()
  })

  it('validates unique name, previews auto-slug, and creates a new container', async () => {
    renderContainers()
    await screen.findByRole('heading', { name: 'dashboard-ui' })

    fireEvent.click(screen.getByRole('button', { name: /Create Container/i }))
    const nameInput = await screen.findByLabelText('Container Name')
    const descInput = screen.getByLabelText('Description')

    fireEvent.change(nameInput, { target: { value: 'Inverter Diagnostics' } })
    fireEvent.change(descInput, { target: { value: 'Drive inverter fault codes and alarms' } })

    expect(screen.getByText('inverter-diagnostics')).toBeInTheDocument()
    expect(await screen.findByText('✓ Unique name verified in stage')).toBeInTheDocument()

    const submitBtn = screen.getAllByRole('button', { name: 'Create Container' }).pop()!
    fireEvent.click(submitBtn)

    expect(await screen.findByRole('heading', { name: 'inverter-diagnostics' })).toBeInTheDocument()
  })

  it('duplicates a container and starts an async job tracker', async () => {
    renderContainers()
    await screen.findByRole('heading', { name: 'dashboard-ui' })

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate dashboard-ui' }))
    expect(
      await screen.findByRole('heading', { name: 'Duplicate Container' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('✓ Unique name verified in stage')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Container' }))

    await waitFor(() => {
      const jobs = Object.values(useUiShellStore.getState().activeJobs)
      expect(jobs.length).toBe(1)
      expect(jobs[0]?.title).toContain('dashboard-ui')
    })
  })

  it('routes SVG-focused container to /containers/svg on Open Container', async () => {
    renderContainers()
    await screen.findByRole('heading', { name: 'motor-wiring-diagrams' })

    const openButtons = screen.getAllByRole('button', { name: /Open Container/i })
    // motor-wiring-diagrams is the 3rd card
    fireEvent.click(openButtons[2]!)
    expect(await screen.findByTestId('svg-route')).toBeInTheDocument()
  })
})
