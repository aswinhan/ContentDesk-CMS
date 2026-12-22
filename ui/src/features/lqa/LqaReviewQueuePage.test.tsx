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
import { LqaReviewQueuePage } from '@/features/lqa/LqaReviewQueuePage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

const initialLqaSnapshot = structuredClone(mockDb.lqaQueueItems)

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
  mockDb.lqaQueueItems.splice(
    0,
    mockDb.lqaQueueItems.length,
    ...structuredClone(initialLqaSnapshot),
  )
  mockDb.lqaApprovedToday = 48
  mockDb.jobs.clear()
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  setInMemoryToken(null)
  useUiShellStore.setState({
    toasts: [],
    activeJobs: {},
    lqaPendingCount: 12,
    theme: 'light',
  })
})

afterAll(() => {
  server.close()
})

function renderLqa(path = '/lqa-queue') {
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
                <Route path="/lqa-queue" element={<LqaReviewQueuePage />} />
                <Route path="/lqa" element={<LqaReviewQueuePage />} />
                <Route path="/" element={<div data-testid="dashboard-route">Dashboard</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 08 — LQA Review Queue', () => {
  it('blocks Developer without lqa.review permission via <RequirePermission>', async () => {
    mockDb.currentUserEmail = 'john.doe@in.abb.com'
    renderLqa()

    expect(await screen.findByText('LQA Review Access Required')).toBeInTheDocument()
  })

  it('filters queue strictly to Fyodor Reviewer assigned scopes (excludes Servo)', async () => {
    mockDb.currentUserEmail = 'fyodor.dostoevsky@in.abb.com'
    renderLqa()

    expect(await screen.findByText(/Scoped to your access: Zelda, GoSelect/i)).toBeInTheDocument()
    expect(screen.getByText('wizard.torque.formula_hint')).toBeInTheDocument()
    expect(screen.getByText('checkout.bom.export_summary')).toBeInTheDocument()
    expect(screen.queryByText('servo.pid.gain_hint')).not.toBeInTheDocument()
    expect(useUiShellStore.getState().lqaPendingCount).toBe(4)
  })

  it('applies 1-Click Fix to clear Rule QA error, approves segment, and decrements live badge count', async () => {
    mockDb.currentUserEmail = 'fyodor.dostoevsky@in.abb.com'
    renderLqa()

    await screen.findByText('wizard.torque.formula_hint')
    const approveBtn = screen.getByRole('button', { name: /✓ Approve Segment/i })
    expect(approveBtn).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /Apply 1-Click Fix/i }))

    await waitFor(
      () => {
        expect(approveBtn).toBeEnabled()
      },
      { timeout: 1000 },
    )

    fireEvent.click(approveBtn)

    await waitFor(() => {
      expect(screen.queryByText('wizard.torque.formula_hint')).not.toBeInTheDocument()
      expect(useUiShellStore.getState().lqaPendingCount).toBe(3)
    })

    const toasts = useUiShellStore.getState().toasts
    expect(
      toasts.some((t) => t.title.includes('Approved & indexed into Translation Memory')),
    ).toBe(true)
  })

  it('Approve All Passing approves non-blocking segments while keeping Rule QA errors in queue', async () => {
    mockDb.currentUserEmail = 'fyodor.dostoevsky@in.abb.com'
    renderLqa()

    const approveAllBtn = await screen.findByRole('button', {
      name: /Approve All Passing \(3\)/i,
    })
    fireEvent.click(approveAllBtn)

    await waitFor(() => {
      expect(screen.queryByText('checkout.bom.export_summary')).not.toBeInTheDocument()
    })

    // Blocking Rule QA error items remain in queue
    expect(screen.getByText('wizard.torque.formula_hint')).toBeInTheDocument()
    expect(useUiShellStore.getState().lqaPendingCount).toBe(1)
  })

  it('opens Reject & Flag reason popover and flags segment on confirm', async () => {
    mockDb.currentUserEmail = 'fyodor.dostoevsky@in.abb.com'
    renderLqa()

    await screen.findByText('wizard.torque.formula_hint')
    fireEvent.click(screen.getByRole('button', { name: /Reject & Flag/i }))

    const reasonBox = await screen.findByPlaceholderText(
      /Explain why this segment needs re-translation/i,
    )
    fireEvent.change(reasonBox, { target: { value: 'Needs manual glossary review for es-ES' } })
    fireEvent.click(screen.getByRole('button', { name: /Confirm Reject/i }))

    await waitFor(() => {
      expect(screen.queryByText('wizard.torque.formula_hint')).not.toBeInTheDocument()
    })
  })
})
