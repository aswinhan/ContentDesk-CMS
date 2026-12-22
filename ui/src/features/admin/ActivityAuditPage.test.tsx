// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setInMemoryToken } from '@/core/api/httpClient'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { ToastStack } from '@/design-system/primitives/ToastStack'
import { ActivityAuditPage } from '@/features/admin/ActivityAuditPage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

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

function renderAudit(initialPath = '/activity-audit') {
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
                <Route path="/activity-audit" element={<ActivityAuditPage />} />
                <Route path="/admin/audit" element={<ActivityAuditPage />} />
              </Routes>
              <ToastStack />
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 15 — Scoped SHA-256 Activity Audit Trail + Diff Inspector', () => {
  it('renders Admin audit trail, verifies SHA-256 hash chain, paginates, and inspects Diff + Signed JSON download', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => 'blob:mock-audit')
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    renderAudit()

    expect(await screen.findByText('Activity Audit Trail')).toBeInTheDocument()
    expect(screen.getByTestId('sha256-chain-verified-pill')).toBeInTheDocument()
    expect(screen.getByText('RBAC & System')).toBeInTheDocument()

    // Verify Hash Chain
    fireEvent.click(screen.getByTestId('verify-hash-chain-btn'))
    expect(await screen.findByText('✓ SHA-256 Chain Verified')).toBeInTheDocument()

    // Load Older Events pagination
    expect(screen.getByTestId('load-older-events-btn')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('load-older-events-btn'))
    expect(await screen.findByTestId('audit-row-aud-111')).toBeInTheDocument()

    // Open Diff Inspector for LIVE_HOTFIX (aud-105)
    fireEvent.click(screen.getByTestId('inspect-diff-btn-aud-105'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Audit Event Diff Inspector')).toBeInTheDocument()
    expect(within(dialog).getByTestId('mandatory-hotfix-reason-callout')).toHaveTextContent(
      'Urgent compliance fix for German drive commissioning sheet',
    )
    expect(within(dialog).getByText('Chain Intact')).toBeInTheDocument()

    // Download Signed JSON
    fireEvent.click(within(dialog).getByTestId('download-signed-json-btn'))
    expect(createObjectUrlSpy).toHaveBeenCalled()

    createObjectUrlSpy.mockRestore()
    revokeObjectUrlSpy.mockRestore()
  })

  it('enforces hard scope isolation for Developer John (zero Stage/Prod/Servo/System logs)', async () => {
    mockDb.currentUserEmail = 'john.doe@in.abb.com'
    renderAudit()

    expect(await screen.findByText('Activity Audit Trail')).toBeInTheDocument()
    expect(screen.getByTestId('scope-lock-pill')).toHaveTextContent(
      'Scoped View: Zelda (dev) • GoSelect (dev, stage)',
    )

    // Admin-only RBAC & System tab must not exist
    expect(screen.queryByText('RBAC & System')).not.toBeInTheDocument()

    // John's Zelda > dev and GoSelect > dev/stage logs ARE visible
    expect(screen.getByTestId('audit-row-aud-103')).toBeInTheDocument()
    expect(screen.getByTestId('audit-row-aud-107')).toBeInTheDocument()

    // Zelda prod-v2 (aud-101, aud-105), Zelda stage (aud-102), Servo (aud-104), and RBAC Platform (aud-108) MUST NOT appear
    expect(screen.queryByTestId('audit-row-aud-101')).not.toBeInTheDocument()
    expect(screen.queryByTestId('audit-row-aud-102')).not.toBeInTheDocument()
    expect(screen.queryByTestId('audit-row-aud-104')).not.toBeInTheDocument()
    expect(screen.queryByTestId('audit-row-aud-105')).not.toBeInTheDocument()
    expect(screen.queryByTestId('audit-row-aud-108')).not.toBeInTheDocument()
  })

  it('blocks Viewer without Audit.View permission via <RequirePermission>', async () => {
    mockDb.currentUserEmail = 'linus.torvalds@in.abb.com'
    renderAudit()

    expect(await screen.findByTestId('audit-access-restricted')).toBeInTheDocument()
    expect(screen.getByText('Access Restricted')).toBeInTheDocument()
  })
})
