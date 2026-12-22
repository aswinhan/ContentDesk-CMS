// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { setupServer } from 'msw/node'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { appRoutes } from '@/app/router'
import { getInMemoryToken, setInMemoryToken } from '@/core/api/httpClient'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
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

beforeEach(() => {
  mockDb.currentUserEmail = 'aswin.rajan@in.abb.com'
  window.innerWidth = 1440
  useUiShellStore.setState({ sidebarCollapsed: false })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  setInMemoryToken(null)
  useUiShellStore.setState({
    toasts: [],
    sidebarCollapsed: false,
    activeProjectId: 'proj-zelda',
    activeEnvironmentId: 'env-zelda-stage',
  })
})

afterAll(() => {
  server.close()
})

function renderAppAt(initialPath: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [initialPath],
  })

  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <Tooltip.Provider>
          <AuthProvider>
            <RouterProvider router={memoryRouter} />
          </AuthProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>,
  )

  return { ...rendered, queryClient, memoryRouter }
}

describe('Issue #34: Outer Auth Guard, Sign-Out Redirect & Sidebar User Cleanup', () => {
  it('redirects to /login -> /signin when clicking Sign Out from /language-hub without rendering 403', async () => {
    const { queryClient, memoryRouter } = renderAppAt('/language-hub')

    // Wait for authenticated shell & sidebar user profile to appear
    expect(await screen.findByText('Aswin Rajan')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()

    // Seed a cached query and persisted auth key to verify cleanup
    queryClient.setQueryData(['projects'], [{ id: 'proj-zelda', name: 'Zelda' }])
    window.localStorage.setItem('contentdesk-auth', 'stale-session')
    expect(queryClient.getQueryCache().getAll().length).toBeGreaterThan(0)

    // Click Sign Out in sidebar footer
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    await waitFor(() => {
      expect(memoryRouter.state.location.pathname).toBe('/signin')
    })

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(screen.queryByTestId('route-403-access-denied')).not.toBeInTheDocument()
    expect(screen.queryByText('Aswin Rajan')).not.toBeInTheDocument()
    expect(mockDb.currentUserEmail).toBe('')
    expect(getInMemoryToken()).toBeNull()
    expect(window.localStorage.getItem('contentdesk-auth')).toBeNull()
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
  })

  it.each(['/', '/language-hub', '/environments', '/admin/audit'])(
    'redirects unauthenticated visit to %s immediately to /login -> /signin',
    async (protectedPath) => {
      mockDb.currentUserEmail = ''
      const { memoryRouter } = renderAppAt(protectedPath)

      await waitFor(() => {
        expect(memoryRouter.state.location.pathname).toBe('/signin')
      })

      expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
      expect(screen.queryByTestId('route-403-access-denied')).not.toBeInTheDocument()
      expect(screen.queryByText('Aswin Rajan')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Primary Workspace Navigation')).not.toBeInTheDocument()
    },
  )

  it('signing out as Admin and signing back in as Reviewer shows Reviewer profile with no stale Admin info', async () => {
    const { memoryRouter } = renderAppAt('/language-hub')

    expect(await screen.findByText('Aswin Rajan')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    await waitFor(() => {
      expect(memoryRouter.state.location.pathname).toBe('/signin')
    })

    // Sign back in as Reviewer (Fyodor Dostoevsky)
    fireEvent.change(screen.getByLabelText('Company Email'), {
      target: { value: 'fyodor.dostoevsky@in.abb.com' },
    })
    fireEvent.change(screen.getByLabelText('Workspace Password'), {
      target: { value: 'ABB@ContentDesk2026' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(memoryRouter.state.location.pathname).toBe('/')
    })

    expect(await screen.findByText('Fyodor Dostoevsky')).toBeInTheDocument()
    expect(screen.getByText('Reviewer')).toBeInTheDocument()
    expect(screen.queryByText('Aswin Rajan')).not.toBeInTheDocument()
    expect(screen.queryByText('Admin')).not.toBeInTheDocument()
  })
})
