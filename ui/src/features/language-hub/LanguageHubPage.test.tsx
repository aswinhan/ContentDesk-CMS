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
import { useAsyncJobTracker } from '@/core/jobs/useAsyncJobTracker'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { BatchAiConfiguratorModal } from '@/features/language-hub/BatchAiConfiguratorModal'
import { LanguageHubPage } from '@/features/language-hub/LanguageHubPage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { useState } from 'react'

const server = setupServer(...handlers)

const initialGlossarySnapshot = structuredClone(mockDb.glossary)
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
  mockDb.glossary.splice(0, mockDb.glossary.length, ...structuredClone(initialGlossarySnapshot))
  mockDb.lqaQueueItems.splice(
    0,
    mockDb.lqaQueueItems.length,
    ...structuredClone(initialLqaSnapshot),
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
    theme: 'light',
  })
})

afterAll(() => {
  server.close()
})

function renderLanguageHub(path = '/language-hub') {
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
                <Route path="/language-hub" element={<LanguageHubPage />} />
                <Route path="/" element={<div data-testid="dashboard-route">Dashboard</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

function BatchAiHarness() {
  const [open, setOpen] = useState(true)
  const [jobId, setJobId] = useState<string | null>(null)
  useAsyncJobTracker(jobId)
  return (
    <BatchAiConfiguratorModal
      open={open}
      onOpenChange={setOpen}
      projectId="proj-zelda"
      envId="env-zelda-stage"
      containerId="ctr-drive-sizing"
      containerSlug="drive-sizing-wizard"
      targetLocales={['de-DE', 'fr-FR', 'es-ES', 'ja-JP', 'zh-CN', 'it-IT', 'pt-BR']}
      selectedKeyIds={['key-torque-formula', 'key-thermal-qa-err']}
      totalKeysCount={512}
      requiresHotfixReason={false}
      environmentName="stage"
      onJobStarted={(id) => setJobId(id)}
    />
  )
}

describe('Screen 09 — Brand Language Hub & Batch AI Configurator', () => {
  it('renders Glossary with seed terms and Global + Zelda override precedence', async () => {
    renderLanguageHub()

    expect((await screen.findAllByText('GoSelect')).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Zelda').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('λ / π / Ω / ΔT')).toBeInTheDocument()
    expect(screen.getAllByText('Drive Sizing').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Cheap / Basic')).toBeInTheDocument()
    expect(screen.getByText('Overridden by Zelda')).toBeInTheDocument()
  })

  it('enforces Global glossary edits as Admin-only for non-Admin Reviewer', async () => {
    mockDb.currentUserEmail = 'fyodor.dostoevsky@in.abb.com'
    renderLanguageHub()

    await screen.findAllByText('GoSelect')
    const globalSwitch = screen.getByRole('switch', {
      name: 'Toggle GoSelect (Global Corporate Base)',
    })
    expect(globalSwitch).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /Add Glossary Term/i }))
    const globalOpt = await screen.findByRole('option', {
      name: /Global Corporate Base \(Admin Only\)/i,
    })
    expect(globalOpt).toBeDisabled()
  })

  it('switches to Translation Memory tab, searches pairs, and copies target text', async () => {
    renderLanguageHub()
    await screen.findAllByText('GoSelect')

    const tmTab = screen.getByRole('tab', { name: /Translation Memory/i })
    fireEvent.mouseDown(tmTab)
    fireEvent.click(tmTab)

    expect(
      await screen.findByText('Export {count} drive items to BOM sheet.'),
    ).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText('Search Translation Memory pairs...')
    fireEvent.change(searchInput, { target: { value: 'BOM sheet' } })

    expect(
      await screen.findByText('{count} Antriebspositionen in Stückliste exportieren.'),
    ).toBeInTheDocument()
  })

  it('BatchAiConfiguratorModal has ZERO model dropdown, updates estimation live, and starts async job', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <Tooltip.Provider>
            <AuthProvider>
              <MemoryRouter>
                <BatchAiHarness />
              </MemoryRouter>
            </AuthProvider>
          </Tooltip.Provider>
        </MotionConfig>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Batch AI Translation')).toBeInTheDocument()
    // STRICT RULE: ZERO model or provider dropdown
    expect(screen.queryByLabelText(/Model|Provider/i)).not.toBeInTheDocument()

    // 2 keys x 5 default locales = 10 segments
    expect(screen.getByTestId('batch-ai-estimation')).toHaveTextContent(
      '2 keys × 5 locales = 10 segments',
    )

    // Toggle es-ES off -> 2 keys x 4 locales = 8 segments
    fireEvent.click(screen.getByRole('button', { name: 'es-ES' }))
    expect(screen.getByTestId('batch-ai-estimation')).toHaveTextContent(
      '2 keys × 4 locales = 8 segments',
    )

    // Select tone + submit
    fireEvent.click(screen.getByRole('button', { name: 'More Formal (Sie/Vous)' }))
    fireEvent.click(screen.getByRole('button', { name: /Translate 8 Segments/i }))

    await waitFor(() => {
      const jobs = Object.values(useUiShellStore.getState().activeJobs)
      expect(jobs.length).toBe(1)
      expect(jobs[0]?.title).toContain('drive-sizing-wizard')
    })
  })
})
