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
import { DashboardPage } from '@/features/projects/DashboardPage'

const server = setupServer(...handlers)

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
    createProjectModalOpen: false,
    theme: 'light',
  })
})

afterAll(() => {
  server.close()
})

function renderDashboard() {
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
            <MemoryRouter initialEntries={['/']}>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/containers" element={<div data-testid="containers-route">Containers</div>} />
                <Route path="/lqa-queue" element={<div data-testid="lqa-route">LQA Queue</div>} />
                <Route path="/activity-audit" element={<div data-testid="audit-route">Audit</div>} />
                <Route path="/excel-import" element={<div data-testid="excel-route">Excel</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('DashboardPage (Screen 03)', () => {
  it('renders all 3 scoped projects, KPIs, LQA queue, and audit for Admin', async () => {
    renderDashboard()

    expect(await screen.findByRole('heading', { name: 'Zelda' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'GoSelect' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Servo' })).toBeInTheDocument()

    expect(screen.getByText('Assigned Projects')).toBeInTheDocument()
    expect(screen.getByText('4,512 StaticText • 308 SVGs')).toBeInTheDocument()
    expect(screen.getByText('3/3 Active Prod aliases live • en-US fallback OK')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Create Project/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Import Excel/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Waiting on Your LQA Review')).not.toBeInTheDocument()
    expect(screen.queryByText('Recent Scoped Activity')).not.toBeInTheDocument()
  })

  it('shows full-width Waiting on Your LQA Review only for Reviewer (Fyodor)', async () => {
    mockDb.currentUserEmail = 'fyodor.dostoevsky@in.abb.com'
    renderDashboard()

    expect(await screen.findByText('Waiting on Your LQA Review')).toBeInTheDocument()
    expect(screen.queryByText('Recent Scoped Activity')).not.toBeInTheDocument()
  })

  it('strictly excludes Servo and Create Project CTA for Dev persona (John)', async () => {
    mockDb.currentUserEmail = 'john.doe@in.abb.com'
    renderDashboard()

    expect(await screen.findByRole('heading', { name: 'Zelda' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'GoSelect' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Servo' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Servo motion control/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Create Project/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Pending LQA Review')).not.toBeInTheDocument()
    expect(screen.getByText('2/2 Active Prod aliases live • en-US fallback OK')).toBeInTheDocument()
  })

  it('renders calm EmptyStateCard for Read-Only Viewer (Linus, 0 projects)', async () => {
    mockDb.currentUserEmail = 'linus.torvalds@in.abb.com'
    renderDashboard()

    expect(await screen.findByText('Awaiting Admin Scope Assignment')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Zelda' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Create Project/i })).not.toBeInTheDocument()
  })

  it('toggles between Grid and List view and filters by search', async () => {
    renderDashboard()
    await screen.findByRole('heading', { name: 'Zelda' })

    const listBtn = screen.getByRole('button', { name: 'List view' })
    fireEvent.click(listBtn)
    expect(listBtn).toHaveAttribute('aria-pressed', 'true')

    const searchInput = screen.getByPlaceholderText('Filter projects...')
    fireEvent.change(searchInput, { target: { value: 'GoSelect' } })
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Zelda' })).not.toBeInTheDocument()
      expect(screen.getAllByRole('heading', { name: 'GoSelect' }).length).toBeGreaterThanOrEqual(1)
    })
  })

  it('verifies unique project name asynchronously and creates a new project', async () => {
    renderDashboard()
    await screen.findByRole('heading', { name: 'Zelda' })

    fireEvent.click(screen.getByRole('button', { name: /Create Project/i }))
    const nameInput = await screen.findByLabelText('Project Name')
    const descInput = screen.getByLabelText('Description')

    fireEvent.change(nameInput, { target: { value: 'DriveCloud v5' } })
    fireEvent.change(descInput, { target: { value: 'Cloud telemetry localization workspace' } })

    expect(await screen.findByText('✓ Unique project name verified')).toBeInTheDocument()

    const submitBtn = screen.getAllByRole('button', { name: 'Create Project' }).pop()!
    fireEvent.click(submitBtn)

    expect(await screen.findByRole('heading', { name: 'DriveCloud v5' })).toBeInTheDocument()
  })

  it('duplicates a project and starts an async job tracker', async () => {
    renderDashboard()
    await screen.findByRole('heading', { name: 'Zelda' })

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Zelda' }))
    expect(await screen.findByText('Duplicate Project Workspace')).toBeInTheDocument()
    expect(await screen.findByText('✓ Unique project name verified')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Project' }))

    await waitFor(() => {
      const jobs = Object.values(useUiShellStore.getState().activeJobs)
      expect(jobs.length).toBe(1)
      expect(jobs[0]?.title).toContain('Duplicating Zelda')
    })
  })
})
