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
import { sanitizeRichHtml } from '@/features/editors/RichTextTiptapEditor'
import { StaticTextEditorPage } from '@/features/editors/StaticTextEditorPage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

const initialStaticTextSnapshot = structuredClone(mockDb.staticTextKeys)
const initialHistorySnapshot = structuredClone(mockDb.staticTextHistory)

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
  mockDb.staticTextKeys.splice(
    0,
    mockDb.staticTextKeys.length,
    ...structuredClone(initialStaticTextSnapshot),
  )
  mockDb.staticTextHistory = structuredClone(initialHistorySnapshot)
  mockDb.jobs.clear()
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

function renderEditor(
  path = '/projects/proj-zelda/envs/env-zelda-stage/containers/ctr-drive-sizing/static-texts/key-torque-formula',
) {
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
                  path="/projects/:projectId/envs/:envId/containers/:containerId/static-texts/new"
                  element={<StaticTextEditorPage forceNew />}
                />
                <Route
                  path="/projects/:projectId/envs/:envId/containers/:containerId/static-texts/:keyId"
                  element={<StaticTextEditorPage />}
                />
                <Route
                  path="/projects/:projectId/envs/:envId/containers/:containerId"
                  element={<div data-testid="container-workspace">Container Workspace</div>}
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

describe('Screen 07A — StaticText Split Editor', () => {
  it('triggers live 120ms Rule QA blocking error when removing λ or {inertia}, and allows Warning-only MaxLengthExceeded', async () => {
    renderEditor()

    const deInput = (await screen.findByLabelText('de-DE translation')) as HTMLTextAreaElement
    expect(deInput).toBeInTheDocument()

    // Remove λ and {inertia} from de-DE -> triggers blocking Rule QA errors
    fireEvent.change(deInput, {
      target: { value: 'Rotorfluss im Assistenten berechnen.' },
    })

    await waitFor(
      () => {
        expect(screen.getAllByText(/Rule QA Blocked/i).length).toBeGreaterThanOrEqual(2)
      },
      { timeout: 1000 },
    )

    // Restore λ, 2π, {inertia} but exceed 75 chars -> Warning only (not blocking!)
    fireEvent.change(deInput, {
      target: {
        value:
          'Rotorfluss λ = 2π · {inertia} im Assistenten für industrielle Antriebe berechnen.',
      },
    })

    await waitFor(
      () => {
        expect(screen.getByText(/Warning: MaxLengthExceeded/i)).toBeInTheDocument()
      },
      { timeout: 1000 },
    )
  })

  it('applies Safe Fix on es-ES to restore λ and 2π and clear blocking error badge', async () => {
    renderEditor()

    const esCard = await screen.findByTestId('locale-card-es-ES')
    expect(esCard).toHaveTextContent('Rule QA Flagged')

    const applyFixBtn = screen.getByRole('button', { name: /Apply Safe Fix/i })
    fireEvent.click(applyFixBtn)

    await waitFor(
      () => {
        expect(esCard).not.toHaveTextContent('Rule QA Flagged')
      },
      { timeout: 1000 },
    )
  })

  it('switches to RichText / HTML Tiptap editor and sanitizes HTML via DOMPurify', async () => {
    renderEditor()
    await screen.findByLabelText('en-US Source Text')

    fireEvent.click(screen.getByRole('button', { name: 'RichText / HTML' }))
    expect(await screen.findByText('DOMPurify Sanitized HTML')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bold' })).toBeInTheDocument()

    const cleaned = sanitizeRichHtml(
      '<p>Hello <strong>ABB</strong><script>alert(1)</script></p>',
    )
    expect(cleaned).toBe('<p>Hello <strong>ABB</strong></p>')
  })

  it('opens LiveHotfixConfirmationModal on prod-v2 before saving and requires Hotfix Reason', async () => {
    renderEditor(
      '/projects/proj-zelda/envs/env-zelda-prod-v2/containers/ctr-drive-sizing/static-texts/key-torque-formula',
    )

    expect(
      await screen.findByText(/Admin\/Manager Emergency Hotfix Mode Active/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Save Draft/i }))
    expect(
      await screen.findByRole('heading', { name: 'Confirm Live Production Hotfix' }),
    ).toBeInTheDocument()

    const confirmBtn = screen.getByRole('button', { name: /Confirm & Apply Hotfix/i })
    expect(confirmBtn).toBeDisabled()

    fireEvent.change(screen.getByLabelText(/Mandatory Hotfix Reason/i), {
      target: { value: 'INC-5102: Hotfix torque formula note in prod-v2' },
    })
    expect(confirmBtn).toBeEnabled()
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      const toasts = useUiShellStore.getState().toasts
      expect(toasts.some((t) => t.title.includes('StaticText draft saved'))).toBe(true)
    })
  })

  it('opens Version History drawer, restores v4 to draft, and renders mobile Source/Target tabs', async () => {
    renderEditor()
    await screen.findByLabelText('en-US Source Text')

    // Mobile Source / Targets tabs exist
    expect(screen.getByRole('tab', { name: /Source \(en-US\)/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Targets \(12\)/i })).toBeInTheDocument()

    // Open Version History drawer
    fireEvent.click(screen.getByRole('button', { name: /History \(v6\)/i }))
    expect(await screen.findByRole('dialog', { name: 'Version History' })).toBeInTheDocument()
    expect(screen.getByText('v4')).toBeInTheDocument()

    const restoreBtns = screen.getAllByRole('button', { name: /Restore to Draft/i })
    fireEvent.click(restoreBtns[restoreBtns.length - 1]!)

    await waitFor(() => {
      const toasts = useUiShellStore.getState().toasts
      expect(toasts.some((t) => t.title.includes('Restored v4 to draft'))).toBe(true)
    })
  })
})
