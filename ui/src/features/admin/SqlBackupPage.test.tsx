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
import { SqlBackupPage } from '@/features/admin/SqlBackupPage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

const initialBackupSnapshot = structuredClone(mockDb.sqlBackup)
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
  mockDb.sqlBackup = structuredClone(initialBackupSnapshot)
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

function renderSqlBackup(initialPath = '/admin/backups') {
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
                <Route path="/admin/backups" element={<SqlBackupPage />} />
                <Route path="/admin/backup" element={<SqlBackupPage />} />
              </Routes>
              <ToastStack />
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 16 — SQL Server Database Backup, Restore & Automated Scheduler', () => {
  it('blocks ../ traversal in filename, creates manual .bak snapshot, and toggles Daily/Weekly scheduler', async () => {
    renderSqlBackup()

    expect(await screen.findByText('SQL Server Database Backup & Restore')).toBeInTheDocument()
    expect(screen.getByTestId('auto-backup-status-pill')).toHaveTextContent(
      'Auto-Backup Active (Daily 02:00 AM)',
    )

    // Filename regex blocks ../ traversal
    const fileInput = screen.getByLabelText('Custom File Name')
    fireEvent.change(fileInput, { target: { value: '../etc/passwd.bak' } })
    expect(screen.getByTestId('filename-validation-error')).toBeInTheDocument()
    expect(screen.getByTestId('create-bak-btn')).toBeDisabled()

    // Valid filename creates manual snapshot and appends to history
    fireEvent.change(fileInput, { target: { value: 'ContentDeskDb_20261218_manual.bak' } })
    expect(screen.queryByTestId('filename-validation-error')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('create-bak-btn'))

    expect(await screen.findByText('Manual .bak snapshot created')).toBeInTheDocument()
    expect((await screen.findAllByText('ContentDeskDb_20261218_manual.bak')).length).toBeGreaterThan(0)
    expect(mockDb.auditLogs[0]?.action).toBe('SQL_BACKUP_CREATED')

    // Daily <-> Weekly scheduler switch
    const daySelect = screen.getByLabelText('Day of Week')
    expect(daySelect).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Weekly' }))
    expect(daySelect).not.toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save Schedule' }))
    expect(await screen.findByText('Backup schedule saved')).toBeInTheDocument()
  })

  it('requires mandatory Restore Reason + RESTORE confirmation before executing database restore', async () => {
    renderSqlBackup()
    expect(await screen.findByText('Restore Database from .bak Snapshot')).toBeInTheDocument()

    const openRestoreBtn = screen.getByTestId('open-restore-confirm-btn')
    expect(openRestoreBtn).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Mandatory Restore Reason'), {
      target: { value: 'Rollback corrupted stage import batch #42' },
    })
    expect(openRestoreBtn).not.toBeDisabled()
    fireEvent.click(openRestoreBtn)

    const dialog = await screen.findByRole('dialog')
    const confirmBtn = within(dialog).getByTestId('confirm-restore-submit-btn')
    expect(confirmBtn).toBeDisabled()

    fireEvent.change(within(dialog).getByLabelText('Type RESTORE to confirm'), {
      target: { value: 'RESTORE' },
    })
    expect(confirmBtn).not.toBeDisabled()
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(await screen.findByText('Database restore completed')).toBeInTheDocument()
    expect(mockDb.auditLogs[0]?.action).toBe('SQL_DATABASE_RESTORED')
    expect(mockDb.auditLogs[0]?.hotfixReason).toBe('Rollback corrupted stage import batch #42')
  })

  it('blocks non-Admin users via <RequirePermission permission="Admin.Access">', async () => {
    mockDb.currentUserEmail = 'john.doe@in.abb.com'
    renderSqlBackup()

    expect(await screen.findByTestId('backup-access-restricted')).toBeInTheDocument()
    expect(screen.getByText('Access Restricted')).toBeInTheDocument()
  })
})
