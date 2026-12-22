// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setInMemoryToken } from '@/core/api/httpClient'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { ToastStack } from '@/design-system/primitives/ToastStack'
import { RbacMatrixPage } from '@/features/admin/RbacMatrixPage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

const initialRbacSnapshot = structuredClone(mockDb.rbacMatrix)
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
  mockDb.rbacMatrix = structuredClone(initialRbacSnapshot)
  mockDb.auditLogs.splice(0, mockDb.auditLogs.length, ...structuredClone(initialAuditSnapshot))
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

function renderUsersTab(initialPath = '/admin/rbac?tab=users') {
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
            <MemoryRouter initialEntries={[initialPath]}>
              <Routes>
                <Route path="/admin/rbac" element={<RbacMatrixPage />} />
              </Routes>
              <ToastStack />
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 14B — User Access & Scope Matrix + Modals', () => {
  it('promotes Linus Torvalds from Viewer to Content Editor and assigns Project/Env scope', async () => {
    renderUsersTab()

    const linusRow = await screen.findByTestId('user-row-usr-linus')
    expect(within(linusRow).getByText('New Self-Sign-Up')).toBeInTheDocument()
    expect(within(linusRow).getByText('No Projects Assigned')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('edit-scope-btn-usr-linus'))

    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Assigned Role Template'), {
      target: { value: 'role-editor' },
    })

    // Grant Zelda scope
    fireEvent.click(within(dialog).getByTestId('grant-another-project-btn'))
    expect(await within(dialog).findByTestId('scope-card-proj-zelda')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByTestId('save-user-scope-btn'))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    const updatedLinus = await screen.findByTestId('user-row-usr-linus')
    expect(within(updatedLinus).getByText('Content Editor')).toBeInTheDocument()
    expect(within(updatedLinus).queryByText('No Projects Assigned')).not.toBeInTheDocument()
    expect(mockDb.auditLogs[0]?.action).toBe('RBAC_USER_SCOPE_UPDATED')
  })

  it('blocks prod-v2 for Developer John Doe, generates one-time temp password, and supports Deactivate', async () => {
    renderUsersTab()

    await screen.findByTestId('user-row-usr-john')
    fireEvent.click(screen.getByTestId('edit-scope-btn-usr-john'))

    const dialog = await screen.findByRole('dialog')
    // Active Prod blocked for Developer
    const prodPill = within(dialog).getByTestId('env-pill-env-zelda-prod-v2')
    expect(prodPill).toBeDisabled()

    // Toggle stage on Zelda
    fireEvent.click(within(dialog).getByTestId('env-pill-env-zelda-stage'))

    // Generate One-Time Temp Password
    fireEvent.click(within(dialog).getByTestId('generate-temp-password-btn'))
    expect(await within(dialog).findByTestId('temp-password-reveal-card')).toBeInTheDocument()

    // Set status to Deactivated (no hard delete!)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivated' }))
    fireEvent.click(within(dialog).getByTestId('save-user-scope-btn'))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    const updatedJohn = await screen.findByTestId('user-row-usr-john')
    expect(within(updatedJohn).getByText('Deactivated')).toBeInTheDocument()
  })

  it('creates a new internal @in.abb.com user via + Add User modal with one-time temp password', async () => {
    renderUsersTab()

    expect(await screen.findByTestId('add-user-btn')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('add-user-btn'))

    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('New user full name'), {
      target: { value: 'Ananya Sharma' },
    })
    fireEvent.change(within(dialog).getByLabelText('New user email'), {
      target: { value: 'ananya.sharma@in.abb.com' },
    })
    fireEvent.click(within(dialog).getByTestId('submit-add-user-btn'))

    expect(await within(dialog).findByTestId('add-user-temp-password-card')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect((await screen.findAllByText('Ananya Sharma')).length).toBeGreaterThan(0)
  })
})
