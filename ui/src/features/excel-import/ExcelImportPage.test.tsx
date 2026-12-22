// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { setInMemoryToken } from '@/core/api/httpClient'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { ToastStack } from '@/design-system/primitives/ToastStack'
import { ExcelImportPage } from '@/features/excel-import/ExcelImportPage'
import { mockDb } from '@/mocks/db'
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

const initialStaticKeysSnapshot = structuredClone(mockDb.staticTextKeys)
const initialContainersSnapshot = structuredClone(mockDb.containers)

beforeEach(() => {
  mockDb.currentUserEmail = 'aswin.rajan@in.abb.com'
  mockDb.staticTextKeys.splice(
    0,
    mockDb.staticTextKeys.length,
    ...structuredClone(initialStaticKeysSnapshot),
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
    activeProjectId: 'proj-zelda',
    activeEnvironmentId: 'env-zelda-stage',
    theme: 'light',
  })
})

afterAll(() => {
  server.close()
})

function renderExcelImport(path = '/excel-import') {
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
                <Route path="/excel-import" element={<ExcelImportPage />} />
                <Route path="/containers" element={<div data-testid="containers-route">Containers</div>} />
              </Routes>
              <ToastStack />
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 10A — Smart Excel Import Upload & Validate', () => {
  it('blocks Viewer without Excel.Import permission via <RequirePermission>', async () => {
    const viewer = mockDb.users.find((u) => u.roleName === 'Viewer')
    if (viewer) {
      mockDb.currentUserEmail = viewer.email
    }
    renderExcelImport()

    expect(await screen.findByText('Excel Import Access Required')).toBeInTheDocument()
  })

  it('highlights dropzone on drag-over and shows inline errors for oversized or invalid files', async () => {
    renderExcelImport()

    const dropzone = await screen.findByTestId('excel-dropzone')
    fireEvent.dragOver(dropzone)
    expect(dropzone.className).toContain('border-primary')

    fireEvent.dragLeave(dropzone)
    expect(dropzone.className).not.toContain('border-primary')

    const oversizedFile = new File(['x'], 'huge_export.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    Object.defineProperty(oversizedFile, 'size', { value: 26 * 1024 * 1024 })
    fireEvent.drop(dropzone, { dataTransfer: { files: [oversizedFile] } })

    expect(await screen.findByRole('alert')).toHaveTextContent('exceeds the 25 MB limit')

    const missingEnUsFile = new File(['Key,de_DE\na.b,Hallo'], 'missing-enus.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    fireEvent.drop(dropzone, { dataTransfer: { files: [missingEnUsFile] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Mandatory en_US source column is missing')
  })

  it('loads Sample Q4 Update, shows 4 additive tiles, updates AI math, runs Dry Run toast, and navigates to Step 2', async () => {
    renderExcelImport()

    const loadSampleBtn = await screen.findByRole('button', { name: /Load Sample Q4 Update/i })
    fireEvent.click(loadSampleBtn)

    expect(
      await screen.findByText(/drive-sizing-wizard_q4_update\.xlsx • 1\.4 MB • 526 rows parsed/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/✓ Mandatory en_US column verified/i)).toBeInTheDocument()

    // 4 additive breakdown tiles
    expect(screen.getByText('+14')).toBeInTheDocument()
    expect(screen.getByText('508')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()

    // Zero AI model/provider dropdowns
    expect(screen.queryByLabelText(/AI Model|AI Provider/i)).not.toBeInTheDocument()
    expect(screen.getByText('Central Corporate AI Engine (Admin Managed)')).toBeInTheDocument()

    // AI estimation math updates when toggling locale chips
    const estimation = screen.getByTestId('ai-estimation-footer')
    expect(estimation).toHaveTextContent('14 new keys × 5 locales = 70 AI segments • ~4,900 estimated chars')

    const deChip = screen.getByRole('button', { name: 'de-DE' })
    fireEvent.click(deChip)
    expect(estimation).toHaveTextContent('14 new keys × 4 locales = 56 AI segments • ~3,920 estimated chars')

    // Toggle AI switch off & back on
    const aiSwitch = screen.getByRole('switch', { name: /Translate empty target cells automatically/i })
    fireEvent.click(aiSwitch)
    await waitFor(() => {
      expect(screen.queryByTestId('ai-estimation-footer')).not.toBeInTheDocument()
    })
    fireEvent.click(aiSwitch)
    expect(await screen.findByTestId('ai-estimation-footer')).toBeInTheDocument()

    // Dry Run toast
    fireEvent.click(screen.getByRole('button', { name: /Validate Only \(Dry Run\)/i }))
    expect(await screen.findByText('Dry Run Validation Passed')).toBeInTheDocument()

    // Continue to Step 2
    fireEvent.click(screen.getByRole('button', { name: /Continue to Resolve 4 Conflicts/i }))
    expect(await screen.findByTestId('excel-step-2-view')).toBeInTheDocument()
    expect(screen.getByText(/2 of 4 conflicts resolved • 2 pending/i)).toBeInTheDocument()
  })

  it('resolves conflicts in Step 2 with word-level Red/Mint diffs, bulk actions, 100% progress, and commits Step 3 additively', async () => {
    const initialCount = mockDb.staticTextKeys.length
    renderExcelImport()

    fireEvent.click(await screen.findByRole('button', { name: /Load Sample Q4 Update/i }))
    await screen.findByText(/drive-sizing-wizard_q4_update\.xlsx/i)

    fireEvent.click(screen.getByRole('button', { name: /Continue to Resolve 4 Conflicts/i }))
    const step2 = await screen.findByTestId('excel-step-2-view')

    // Word-level Red/Mint diff highlighting and symbol/length badges
    const card1 = within(step2).getByTestId('conflict-card-conf-1')
    expect(within(card1).getByText('DB Primary v5')).toBeInTheDocument()
    expect(within(card1).getByText('Incoming Row #48')).toBeInTheDocument()
    expect(within(card1).getByText(/Symbols λ, 2π, \{inertia\} intact/i)).toBeInTheDocument()
    const marks = card1.querySelectorAll('mark')
    expect(marks.length).toBeGreaterThanOrEqual(2)

    const card2 = within(step2).getByTestId('conflict-card-conf-2')
    expect(
      within(card2).getByText(/⚠ 84 \/ 80 chars — will flag in LQA Review Queue if accepted/i),
    ).toBeInTheDocument()

    // Continue to Step 3 is disabled while 2 conflicts are pending
    expect(
      within(step2).getByRole('button', { name: /Continue to Final Ingest \(Step 3\)/i }),
    ).toBeDisabled()

    // Bulk Keep All Current DB resolves all 4
    fireEvent.click(within(step2).getByRole('button', { name: /Keep All Current DB/i }))
    expect(within(step2).getByTestId('conflict-progress-label')).toHaveTextContent(
      '4 of 4 conflicts resolved • 0 pending',
    )
    expect(
      within(step2).getByRole('button', { name: /Continue to Final Ingest \(Step 3\)/i }),
    ).not.toBeDisabled()

    // Bulk Accept All Excel Overwrites keeps 100% resolved
    fireEvent.click(within(step2).getByRole('button', { name: /Accept All Excel Overwrites/i }))
    expect(within(step2).getByTestId('conflict-progress-label')).toHaveTextContent(
      '4 of 4 conflicts resolved • 0 pending',
    )

    // Proceed to Step 3 Final Ingest
    fireEvent.click(
      within(step2).getByRole('button', { name: /Continue to Final Ingest \(Step 3\)/i }),
    )
    const step3 = await screen.findByTestId('excel-step-3-view')
    expect(within(step3).getByText('Excel Import Completed Successfully')).toBeInTheDocument()
    expect(within(step3).getByText(/Batch ID: IMP-2026-Q4-/i)).toBeInTheDocument()
    expect(within(step3).getByText('+14')).toBeInTheDocument()
    expect(within(step3).getByText('508')).toBeInTheDocument()
    expect(within(step3).getByText('4 / 0')).toBeInTheDocument()
    expect(within(step3).getByText('0')).toBeInTheDocument()

    // Additive & Non-Destructive: 14 new keys inserted, 0 omitted keys deleted
    expect(mockDb.staticTextKeys.length).toBe(initialCount + 14)
    const updatedKey = mockDb.staticTextKeys.find(
      (k) => k.keyPath === 'wizard.torque.formula_hint',
    )
    expect(updatedKey?.translations['de-DE']?.value).toBe(
      'Rotorfluss λ = 2π · {inertia} vor Antriebsauslegung berechnen.',
    )
  })

  it('requires Hotfix Reason on Step 3 when importing directly into Active Production', async () => {
    renderExcelImport()

    const envSelect = await screen.findByLabelText('Target Environment')
    await screen.findByRole('option', { name: /Active Production/i })
    fireEvent.change(envSelect, { target: { value: 'env-zelda-prod-v2' } })

    fireEvent.click(screen.getByRole('button', { name: /Load Sample Q4 Update/i }))
    await screen.findByText(/drive-sizing-wizard_q4_update\.xlsx/i)

    fireEvent.click(screen.getByRole('button', { name: /Continue to Resolve 4 Conflicts/i }))
    const step2 = await screen.findByTestId('excel-step-2-view')
    fireEvent.click(within(step2).getByRole('button', { name: /Accept All Excel Overwrites/i }))
    fireEvent.click(
      within(step2).getByRole('button', { name: /Continue to Final Ingest \(Step 3\)/i }),
    )

    const prodGate = await screen.findByTestId('excel-step-3-prod-gate')
    const confirmBtn = within(prodGate).getByRole('button', {
      name: /Confirm Active Production Ingest/i,
    })
    expect(confirmBtn).toBeDisabled()

    fireEvent.change(within(prodGate).getByLabelText('Hotfix Reason'), {
      target: { value: 'Urgent Q4 safety compliance label update' },
    })
    expect(confirmBtn).not.toBeDisabled()
    fireEvent.click(confirmBtn)

    expect(await screen.findByTestId('excel-step-3-view')).toBeInTheDocument()
    expect(screen.getByText(/Hotfix: Urgent Q4 safety compliance label update/i)).toBeInTheDocument()
  })
})
