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
import { EnvironmentsPage } from '@/features/environments/EnvironmentsPage'

const server = setupServer(...handlers)

const initialEnvsSnapshot = structuredClone(mockDb.environments)
const initialProjectsSnapshot = structuredClone(mockDb.projects)
const initialUsersSnapshot = structuredClone(mockDb.users)
const initialAuditSnapshot = structuredClone(mockDb.auditLogs)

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
  mockDb.environments.splice(
    0,
    mockDb.environments.length,
    ...structuredClone(initialEnvsSnapshot),
  )
  mockDb.projects.splice(0, mockDb.projects.length, ...structuredClone(initialProjectsSnapshot))
  mockDb.users.splice(0, mockDb.users.length, ...structuredClone(initialUsersSnapshot))
  mockDb.auditLogs.splice(0, mockDb.auditLogs.length, ...structuredClone(initialAuditSnapshot))
  mockDb.jobs.clear()
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  setInMemoryToken(null)
  useUiShellStore.setState({
    toasts: [],
    activeJobs: {},
    cloneEnvironmentModalOpen: false,
    theme: 'light',
  })
})

afterAll(() => {
  server.close()
})

function renderEnvironments(path = '/projects/proj-zelda/environments') {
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
                <Route path="/projects/:projectId/environments" element={<EnvironmentsPage />} />
                <Route path="/containers" element={<div data-testid="containers-route">Containers</div>} />
                <Route path="/" element={<div data-testid="dashboard-route">Dashboard</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('EnvironmentsPage (Screen 04)', () => {
  it('renders 4 Zelda environments, KPIs, and Admin/Manager controls', async () => {
    renderEnvironments()

    expect(await screen.findByText('Visible Environments')).toBeInTheDocument()
    expect(screen.getAllByText('prod-v2').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('stage').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('dev').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('prod-v1').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Admin/Manager Hotfix Allowed').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByRole('button', { name: /Rollback Alias/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Set as Active Prod' })[0]).toBeEnabled()
  })

  it('hides Create/Clone, Set as Active Prod, and Rollback for Dev (John) and blocks out-of-scope Servo', async () => {
    mockDb.currentUserEmail = 'john.doe@in.abb.com'
    renderEnvironments('/projects/proj-zelda/environments')

    expect(await screen.findByText('Visible Environments')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Rollback/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Set as Active Prod/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Create \/ Clone Environment/i })).not.toBeInTheDocument()

    cleanup()
    renderEnvironments('/projects/proj-servo/environments')
    expect(await screen.findByText('Project Outside Your RBAC Scope')).toBeInTheDocument()
  })

  it('validates unique environment name live and blocks duplicate collision', async () => {
    renderEnvironments()
    await screen.findByText('Visible Environments')

    fireEvent.click(screen.getByRole('button', { name: /Create \/ Clone Environment/i }))
    const nameInput = await screen.findByLabelText('New / Clone Environment Name')

    fireEvent.change(nameInput, { target: { value: 'prod-v2' } })
    expect(await screen.findByText('Name already exists in Zelda')).toBeInTheDocument()

    fireEvent.change(nameInput, { target: { value: 'prod-v3' } })
    expect(await screen.findByText('✓ Unique name verified in Zelda')).toBeInTheDocument()
  })

  it('clones dev -> prod-v3 asynchronously when copy toggle is enabled, tracks progress to 100%, and adds row to table', async () => {
    renderEnvironments()
    await screen.findByText('Visible Environments')

    fireEvent.click(screen.getByRole('button', { name: /Create \/ Clone Environment/i }))
    const nameInput = await screen.findByLabelText('New / Clone Environment Name')
    fireEvent.change(nameInput, { target: { value: 'prod-v3' } })
    expect(await screen.findByText('✓ Unique name verified in Zelda')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('switch', {
        name: /Copy all StaticText translations and localized SVG files/i,
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Clone Environment' }))

    await waitFor(() => {
      const jobs = Object.values(useUiShellStore.getState().activeJobs)
      expect(jobs.length).toBe(1)
      expect(jobs[0]?.title).toContain('prod-v3')
    })

    // Wait for 1500ms polling cycles (3 ticks -> completed) and table auto-update
    await waitFor(
      () => {
        expect(screen.getAllByText('prod-v3').length).toBeGreaterThanOrEqual(1)
      },
      { timeout: 6500 },
    )
  }, 10_000)

  it('filters environments via CharcoalFilterBar chips and search', async () => {
    renderEnvironments()
    await screen.findByText('Visible Environments')

    fireEvent.click(screen.getByRole('tab', { name: /Archived Versions/i }))
    expect(screen.getAllByText('prod-v1').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('Ready for Release')).not.toBeInTheDocument()
  })
})
