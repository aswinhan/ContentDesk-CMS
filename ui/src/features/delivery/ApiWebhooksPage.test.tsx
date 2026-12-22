// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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
import { ApiWebhooksPage } from '@/features/delivery/ApiWebhooksPage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

const initialTokensSnapshot = structuredClone(mockDb.apiTokens)
const initialDeliveriesSnapshot = structuredClone(mockDb.webhookDeliveries)
const initialEnvsSnapshot = structuredClone(mockDb.environments)
const initialProjectsSnapshot = structuredClone(mockDb.projects)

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
  mockDb.apiTokens.splice(0, mockDb.apiTokens.length, ...structuredClone(initialTokensSnapshot))
  mockDb.webhookDeliveries.splice(
    0,
    mockDb.webhookDeliveries.length,
    ...structuredClone(initialDeliveriesSnapshot),
  )
  mockDb.environments.splice(0, mockDb.environments.length, ...structuredClone(initialEnvsSnapshot))
  mockDb.projects.splice(0, mockDb.projects.length, ...structuredClone(initialProjectsSnapshot))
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

function renderApiWebhooks(path = '/api-webhooks') {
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
                <Route path="/api-webhooks" element={<ApiWebhooksPage />} />
                <Route
                  path="/admin/audit"
                  element={<div data-testid="audit-route">Activity Audit</div>}
                />
              </Routes>
              <ToastStack />
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 12 — Scoped API Keys, HMAC Webhooks & Pre-Flight Prod Switch Gate', () => {
  it('provisions a scoped token with one-time reveal and revokes an existing token', async () => {
    renderApiWebhooks()

    expect(await screen.findByText('Zelda Web Prod Delivery')).toBeInTheDocument()

    // Provision Token modal
    fireEvent.click(screen.getByRole('button', { name: /Provision Token/i }))
    fireEvent.change(screen.getByLabelText('Token Name'), {
      target: { value: 'Zelda Mobile App Key' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Generate Token' }))

    const revealBox = await screen.findByTestId('one-time-token-reveal')
    expect(within(revealBox).getByText(/Shown once — only SHA-256 hash stored/i)).toBeInTheDocument()
    expect(revealBox.textContent).toMatch(/cd_live_/)

    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('Zelda Mobile App Key')).toBeInTheDocument()

    // Revoke first token (wait for modal exit animation to release inert)
    const revokeBtns = await screen.findAllByRole('button', { name: /Revoke/i })
    fireEvent.click(revokeBtns[0]!)
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm Revoke' }))
    expect(await screen.findByText('API Token Revoked')).toBeInTheDocument()
  })

  it('validates HTTPS + allowlist hostnames and records Test Ping delivery attempts', async () => {
    renderApiWebhooks()

    await screen.findByText('Zelda Web Prod Delivery')
    const urlInput = screen.getByLabelText(/Endpoint URL/i)
    fireEvent.change(urlInput, { target: { value: 'http://insecure.example.com/hook' } })
    expect(screen.getByText(/Endpoint URL must use HTTPS/i)).toBeInTheDocument()

    fireEvent.change(urlInput, { target: { value: 'https://unlisted.external.io/hook' } })
    expect(screen.getByTestId('webhook-allowlist-warning')).toHaveTextContent(
      'unlisted.external.io',
    )

    fireEvent.change(urlInput, { target: { value: 'https://hooks.abb.com/contentdesk/events' } })
    expect(screen.queryByTestId('webhook-allowlist-warning')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Send Test Ping/i }))
    expect(await screen.findByText('Test Ping Delivered')).toBeInTheDocument()
    const list = screen.getByTestId('webhook-deliveries-list')
    expect(await within(list).findByText('webhook.test_ping')).toBeInTheDocument()
    expect(within(list).getAllByText('200 OK • 42ms').length).toBeGreaterThanOrEqual(1)
  })

  it('hides Preview Prod Switch Gate and provides dynamic Target Environment dropdown in Provision Token modal', async () => {
    renderApiWebhooks()

    expect(await screen.findByText('Zelda Web Prod Delivery')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Preview Prod Switch Gate/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Provision Token/i }))
    const targetEnvSelect = await screen.findByLabelText('Target Environment')
    expect(targetEnvSelect).toHaveValue('production_alias')
    expect(within(targetEnvSelect).getByText(/Production Alias/i)).toBeInTheDocument()
    expect(within(targetEnvSelect).getByText('stage')).toBeInTheDocument()
    expect(within(targetEnvSelect).getByText('dev')).toBeInTheDocument()
  })
})
