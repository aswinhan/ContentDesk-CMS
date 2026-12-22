// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { apiRequest, setInMemoryToken } from '@/core/api/httpClient'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { Permission } from '@/core/auth/permissions'
import { RoutePermissionGuard } from '@/core/auth/RoutePermissionGuard'
import { selectScopedLqaCount } from '@/core/lqa/lqaSelectors'
import { TopContextBar } from '@/design-system/layout/TopContextBar'
import { AuditDiffInspectorModal } from '@/features/admin/AuditDiffInspectorModal'
import { getUserWithPermissions, mockDb } from '@/mocks/db'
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
})

afterAll(() => {
  server.close()
})

function renderWithAuth(ui: React.ReactNode, initialPath = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <Tooltip.Provider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('RBAC, TopContextBar Minimalism & Audit Diff Inspector', () => {
  it('renders minimal TopContextBar without Ctrl+K badge, scope pill, review pill, or duplicate CTAs', async () => {
    renderWithAuth(<TopContextBar />)

    expect(await screen.findByText('Search projects, keys, SVGs...')).toBeInTheDocument()
    expect(screen.queryByText('Ctrl+K')).not.toBeInTheDocument()
    expect(screen.queryByText(/to review/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Project/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Clone Environment/i })).not.toBeInTheDocument()
  })

  it('renders 403 Access Denied when Developer navigates directly to /lqa', async () => {
    mockDb.currentUserEmail = 'john.doe@in.abb.com'
    renderWithAuth(
      <Routes>
        <Route
          path="/lqa"
          element={
            <RoutePermissionGuard requiredPermissions={[Permission.LQA_REVIEW]}>
              <div>LQA Content</div>
            </RoutePermissionGuard>
          }
        />
      </Routes>,
      '/lqa',
    )

    expect(await screen.findByTestId('route-403-access-denied')).toBeInTheDocument()
    expect(screen.getByText('403 Access Denied')).toBeInTheDocument()
    expect(screen.getByTestId('return-to-dashboard-btn')).toBeInTheDocument()
  })

  it('returns HTTP 403 Forbidden from MSW when Developer attempts environment creation/clone', async () => {
    mockDb.currentUserEmail = 'john.doe@in.abb.com'
    await expect(
      apiRequest('/projects/proj-zelda/environments/clone', {
        method: 'POST',
        body: { newName: 'dev-copy', copyContent: false },
        skipAuthRetry: true,
      }),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('computes scoped LQA count 1:1 from lqaQueueItems for Reviewer vs Developer', () => {
    const fyodor = getUserWithPermissions(
      mockDb.users.find((u) => u.email === 'fyodor.dostoevsky@in.abb.com')!,
    )
    const john = getUserWithPermissions(
      mockDb.users.find((u) => u.email === 'john.doe@in.abb.com')!,
    )
    expect(selectScopedLqaCount(mockDb.lqaQueueItems, fyodor)).toBe(4)
    expect(selectScopedLqaCount(mockDb.lqaQueueItems, john)).toBe(0)
  })

  it('renders AuditDiffInspectorModal with side-by-side BEFORE and AFTER visual cards', async () => {
    const sampleEvent = {
      ...mockDb.auditLogs[0]!,
      projectName: 'Zelda',
      actorType: 'Human' as const,
    }
    renderWithAuth(
      <AuditDiffInspectorModal open onOpenChange={() => {}} event={sampleEvent} />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('audit-visual-field-changes')).toBeInTheDocument()
    })
    expect(screen.getByText('BEFORE')).toBeInTheDocument()
    expect(screen.getByText('AFTER')).toBeInTheDocument()
    expect(screen.getByText('RAW AUDIT PAYLOAD (JSON)')).toBeInTheDocument()
  })
})
