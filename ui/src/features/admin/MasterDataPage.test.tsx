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
import { MasterDataPage } from '@/features/admin/MasterDataPage'
import { ApiWebhooksPage } from '@/features/delivery/ApiWebhooksPage'
import { mockDb } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

const initialMasterDataSnapshot = structuredClone(mockDb.masterData)
const initialAllowedWebhookHosts = [...mockDb.allowedWebhookHosts]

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
  mockDb.masterData = structuredClone(initialMasterDataSnapshot)
  mockDb.allowedWebhookHosts.splice(
    0,
    mockDb.allowedWebhookHosts.length,
    ...initialAllowedWebhookHosts,
  )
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
    masterDataDirty: false,
    masterDataSaveHandler: null,
  })
})

afterAll(() => {
  server.close()
})

function clickTab(name: RegExp) {
  const tab = screen.getByRole('tab', { name })
  fireEvent.mouseDown(tab, { button: 0 })
  fireEvent.click(tab)
}

function renderMasterData(initialPath = '/admin/master-data') {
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
                <Route path="/admin/master-data" element={<MasterDataPage />} />
                <Route path="/api-webhooks" element={<ApiWebhooksPage />} />
              </Routes>
              <ToastStack />
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )
}

describe('Screen 13 — Admin Master Data & Centralized AI Settings', () => {
  it('renders Tab 1 AI Provider, locks LQA & SVG policies, tests connection, and supports Undo Changes', async () => {
    renderMasterData()

    expect(await screen.findByText('Single Primary AI Provider')).toBeInTheDocument()
    expect(screen.getByText('Model Selection Locked')).toBeInTheDocument()
    expect(screen.getByTestId('ai-connection-status-pill')).toHaveTextContent(
      'Connected • 184ms latency',
    )

    // Locked policies cannot be disabled
    const lqaSwitch = screen.getByRole('switch', { name: 'Mandatory Human LQA Gate' })
    const svgSwitch = screen.getByRole('switch', { name: 'Exclude Images (SVG) from AI' })
    expect(lqaSwitch).toBeDisabled()
    expect(lqaSwitch).toHaveAttribute('aria-checked', 'true')
    expect(svgSwitch).toBeDisabled()
    expect(svgSwitch).toHaveAttribute('aria-checked', 'true')

    // Eye-reveal toggle for Encrypted API Key
    const apiKeyInput = screen.getByLabelText('Encrypted API Key') as HTMLInputElement
    expect(apiKeyInput.value).toContain('••••')
    fireEvent.click(screen.getByRole('button', { name: 'Reveal API key' }))
    expect(apiKeyInput.value).toBe('sk-az-8f31d9c04e7b2a195e4a9c4f')

    // Edit Model Deployment -> dirty floating bar appears -> Undo Changes reverts
    const deploymentInput = screen.getByLabelText('Model Deployment') as HTMLInputElement
    fireEvent.change(deploymentInput, { target: { value: 'gpt-4o-custom-test' } })
    expect(await screen.findByTestId('dirty-save-floating-bar')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Undo Changes/i }))
    await waitFor(() => {
      expect(deploymentInput.value).toBe('gpt-4o-abb-enterprise-prod')
      expect(screen.queryByTestId('dirty-save-floating-bar')).not.toBeInTheDocument()
    })

    // Test Connection triggers toast
    fireEvent.click(screen.getByTestId('test-connection-btn'))
    expect(await screen.findByText(/connection healthy/i)).toBeInTheDocument()
  })

  it('manages Tab 2 Locales & Fallbacks with locked en-US and confirmation before disabling active locale', async () => {
    renderMasterData()

    expect(await screen.findByText('Single Primary AI Provider')).toBeInTheDocument()
    clickTab(/Locales & Fallbacks/i)

    const enUsRow = await screen.findByTestId('locale-row-en-US')
    expect(within(enUsRow).getByText('Mandatory Base')).toBeInTheDocument()
    expect(within(enUsRow).getByRole('switch', { name: 'Toggle en-US active' })).toBeDisabled()

    // Disable de-DE -> opens confirmation modal -> confirm
    const deRow = screen.getByTestId('locale-row-de-DE')
    const deSwitch = within(deRow).getByRole('switch', { name: 'Toggle de-DE active' })
    fireEvent.click(deSwitch)

    expect(await screen.findByText('Disable locale de-DE?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Disable' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(within(screen.getByTestId('locale-row-de-DE')).getByText('Disabled')).toBeInTheDocument()
    })

    // Add new locale pl-PL
    fireEvent.change(screen.getByLabelText('New locale ISO code'), { target: { value: 'pl-PL' } })
    fireEvent.change(screen.getByLabelText('New locale display name'), {
      target: { value: 'Polish (Poland)' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Add Locale/i }))

    expect(await screen.findByTestId('locale-row-pl-PL')).toBeInTheDocument()
  })

  it('manages Tab 3 Allowed Domains & Webhook Hosts and feeds Screen 12 SSRF allowlist validation', async () => {
    renderMasterData()

    expect(await screen.findByText('Single Primary AI Provider')).toBeInTheDocument()
    clickTab(/Allowed Domains & Webhook Hosts/i)

    expect(await screen.findByTestId('domain-item-in.abb.com')).toBeInTheDocument()

    // Add corporate domain
    fireEvent.change(screen.getByLabelText('Corporate domain'), { target: { value: 'abb.com' } })
    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }))
    expect(await screen.findByTestId('domain-item-abb.com')).toBeInTheDocument()

    // Add wildcard webhook host *.internal.abb
    fireEvent.change(screen.getByLabelText('Webhook allowed hostname'), {
      target: { value: '*.internal.abb' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Add Host/i }))
    expect(await screen.findByTestId('webhook-host-pill-*.internal.abb')).toBeInTheDocument()

    // Verify Screen 12 accepts https://ci.internal.abb/events without SSRF warning
    cleanup()
    renderMasterData('/api-webhooks')
    const urlInput = await screen.findByPlaceholderText('https://hooks.abb.com/contentdesk/events')
    fireEvent.change(urlInput, { target: { value: 'https://ci.internal.abb/events' } })
    expect(screen.queryByTestId('webhook-allowlist-warning')).not.toBeInTheDocument()
  })

  it('blocks non-Admin users via <RequirePermission permission="Admin.Access">', async () => {
    mockDb.currentUserEmail = 'linus.torvalds@in.abb.com' // Manager (no Admin.Access)
    renderMasterData()

    expect(await screen.findByTestId('admin-access-restricted')).toBeInTheDocument()
    expect(screen.getByText('Access Restricted')).toBeInTheDocument()
  })
})
