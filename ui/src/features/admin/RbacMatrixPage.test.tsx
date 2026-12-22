// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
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

function renderRbac(initialPath = '/admin/rbac?tab=roles') {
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
                <Route path="/" element={<div data-testid="dashboard-route">Dashboard</div>} />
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

describe('Screen 14A — Users & RBAC Role Permission Matrix', () => {
  it('renders KPI strip, switches all 6 roles, and enforces locked Admin & Manager safeguards', async () => {
    renderRbac()

    expect(await screen.findByText('Users & Role-Based Access Control')).toBeInTheDocument()
    expect(screen.getByTestId('live-enforcement-pill')).toHaveTextContent('Live Enforcement')
    expect(screen.getByTestId('active-grants-pill')).toHaveTextContent('9 of 22 Active')

    // Locked safeguards on Localization Reviewer
    const centralAiRow = screen.getByTestId('perm-row-ai.central_config')
    expect(within(centralAiRow).getByText('Locked to Admin')).toBeInTheDocument()
    expect(within(centralAiRow).getByRole('switch')).toBeDisabled()

    const prodSwitchRow = screen.getByTestId('perm-row-lqa.prod_switch_hotfix')
    expect(within(prodSwitchRow).getByText('Strictly Admin & Manager Only')).toBeInTheDocument()
    expect(within(prodSwitchRow).getByRole('switch')).toBeDisabled()

    // Switch through all remaining roles
    fireEvent.click(screen.getByTestId('role-tile-role-admin'))
    await waitFor(() => {
      expect(screen.getByTestId('active-grants-pill')).toHaveTextContent('22 of 22 Active')
    })

    fireEvent.click(screen.getByTestId('role-tile-role-manager'))
    await waitFor(() => {
      expect(screen.getByTestId('active-grants-pill')).toHaveTextContent('17 of 22 Active')
    })
    // Manager CAN toggle Production Alias Switch
    expect(
      within(screen.getByTestId('perm-row-lqa.prod_switch_hotfix')).getByRole('switch'),
    ).not.toBeDisabled()

    fireEvent.click(screen.getByTestId('role-tile-role-editor'))
    await waitFor(() => {
      expect(screen.getByTestId('active-grants-pill')).toHaveTextContent('10 of 22 Active')
    })

    fireEvent.click(screen.getByTestId('role-tile-role-dev'))
    await waitFor(() => {
      expect(screen.getByTestId('active-grants-pill')).toHaveTextContent('8 of 22 Active')
    })

    fireEvent.click(screen.getByTestId('role-tile-role-viewer'))
    await waitFor(() => {
      expect(screen.getByTestId('active-grants-pill')).toHaveTextContent('3 of 22 Active')
    })
  })

  it('optimistically toggles permission, updates counter & SHA-256 audit log, and shows Saved toast', async () => {
    renderRbac()
    expect(await screen.findByTestId('active-grants-pill')).toHaveTextContent('9 of 22 Active')

    const svgUploadSwitch = within(screen.getByTestId('perm-row-content.upload_svg')).getByRole(
      'switch',
    )
    expect(svgUploadSwitch).toHaveAttribute('aria-checked', 'false')

    const initialAuditLen = mockDb.auditLogs.length
    fireEvent.click(svgUploadSwitch)

    await waitFor(() => {
      expect(screen.getByTestId('active-grants-pill')).toHaveTextContent('10 of 22 Active')
    })
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    expect(mockDb.auditLogs.length).toBe(initialAuditLen + 1)
    expect(mockDb.auditLogs[0]?.action).toBe('RBAC_PERMISSION_UPDATED')
    expect(mockDb.auditLogs[0]?.sha256Hash).toMatch(/^sha256-/)
  })

  it('rolls back optimistic toggle and shows error toast when API fails', async () => {
    server.use(
      http.patch('*/api/v1/admin/rbac/roles/:roleId/permissions', () => {
        return HttpResponse.json(
          { title: 'Simulated failure', status: 500, detail: 'Database lock timeout.' },
          { status: 500 },
        )
      }),
    )

    renderRbac()
    expect(await screen.findByTestId('active-grants-pill')).toHaveTextContent('9 of 22 Active')

    const svgUploadSwitch = within(screen.getByTestId('perm-row-content.upload_svg')).getByRole(
      'switch',
    )
    fireEvent.click(svgUploadSwitch)

    expect(await screen.findByText('Permission update failed')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByTestId('active-grants-pill')).toHaveTextContent('9 of 22 Active')
    })
  })

  it('exports RBAC Matrix JSON summary and blocks non-Admin users', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => 'blob:mock-rbac')
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    renderRbac()
    expect(await screen.findByTestId('export-rbac-matrix-btn')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('export-rbac-matrix-btn'))

    expect(createObjectUrlSpy).toHaveBeenCalled()
    expect(await screen.findByText('RBAC Matrix exported')).toBeInTheDocument()

    createObjectUrlSpy.mockRestore()
    revokeObjectUrlSpy.mockRestore()

    // Non-Admin blocked
    cleanup()
    mockDb.currentUserEmail = 'linus.torvalds@in.abb.com'
    renderRbac()
    expect(await screen.findByTestId('rbac-access-restricted')).toBeInTheDocument()
  })
})
