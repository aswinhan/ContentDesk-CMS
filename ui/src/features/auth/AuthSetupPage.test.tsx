// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { getInMemoryToken, setInMemoryToken } from '@/core/api/httpClient'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { handlers } from '@/mocks/handlers'
import { AuthSetupPage } from '@/features/auth/AuthSetupPage'
import { DashboardPage } from '@/features/projects/DashboardPage'
import { ToastStack } from '@/design-system/primitives/ToastStack'

const server = setupServer(...handlers)

beforeAll(() => {
  server.listen()
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  setInMemoryToken(null)
  useUiShellStore.setState({ toasts: [], theme: 'light' })
  document.documentElement.removeAttribute('data-theme')
})

afterAll(() => {
  server.close()
})

function renderAuthSetup(initialEntry: '/signup' | '/force-reset' = '/signup') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <Tooltip.Provider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialEntry]}>
              <Routes>
                <Route path="/signup" element={<AuthSetupPage initialMode="signup" />} />
                <Route path="/force-reset" element={<AuthSetupPage initialMode="force-reset" />} />
                <Route path="/signin" element={<div data-testid="signin-route">Sign In</div>} />
                <Route
                  path="/"
                  element={
                    <>
                      <DashboardPage />
                      <ToastStack />
                    </>
                  }
                />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </Tooltip.Provider>
      </QueryClientProvider>
    </MotionConfig>,
  )
}

describe('AuthSetupPage (Screen 02)', () => {
  it('renders Zero-Risk Default Access card, Sign Up heading, and zero SSO buttons', () => {
    renderAuthSetup('/signup')
    expect(screen.getByText('Zero-Risk Default Access')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Create workspace account' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Google/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/GitHub/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Microsoft/i)).not.toBeInTheDocument()
  })

  it('shows live @in.abb.com verified badge only for valid @in.abb.com emails', () => {
    renderAuthSetup('/signup')
    const emailInput = screen.getByLabelText('Company Email')

    fireEvent.change(emailInput, { target: { value: 'user@gmail.com' } })
    expect(screen.queryByTestId('email-verified-badge')).not.toBeInTheDocument()

    fireEvent.change(emailInput, { target: { value: 'new.user@in.abb.com' } })
    expect(screen.getByTestId('email-verified-badge')).toHaveTextContent('@in.abb.com verified')
  })

  it('transitions 4-segment password strength meter from Weak to Fair to Good to Strong', () => {
    renderAuthSetup('/signup')
    const pwInput = screen.getByLabelText('Create Workspace Password')

    fireEvent.change(pwInput, { target: { value: 'abc' } })
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-label', 'Password strength: Weak')

    fireEvent.change(pwInput, { target: { value: 'Abcdefgh1' } })
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-label', 'Password strength: Fair')

    fireEvent.change(pwInput, { target: { value: 'Abcdefghij12' } })
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-label', 'Password strength: Good')

    fireEvent.change(pwInput, { target: { value: 'StrongCms!2026' } })
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-label', 'Password strength: Strong')
  })

  it('averts characters on password focus and peeks on eye toggle', () => {
    renderAuthSetup('/signup')
    const stage = screen.getByTestId('huddle-character-stage')
    const pwInput = screen.getByLabelText('Create Workspace Password')

    fireEvent.focus(pwInput)
    expect(stage).toHaveAttribute('data-averted', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(stage).toHaveAttribute('data-peeking', 'true')
  })

  it('switches between Sign Up and Force Password Change modes and auto-selects on /force-reset', async () => {
    renderAuthSetup('/force-reset')
    expect(
      await screen.findByRole('heading', { name: 'Set your permanent password' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Temporary password expires after this step'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Sign Up' }))
    expect(
      await screen.findByRole('heading', { name: 'Create workspace account' }),
    ).toBeInTheDocument()
  })

  it('creates Read-Only Viewer with 0 projects, shows mint Toast, and renders EmptyStateCard on /', async () => {
    renderAuthSetup('/signup')
    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: { value: 'Neha Kulkarni' },
    })
    fireEvent.change(screen.getByLabelText('Company Email'), {
      target: { value: 'neha.kulkarni@in.abb.com' },
    })
    fireEvent.change(screen.getByLabelText('Create Workspace Password'), {
      target: { value: 'StrongCms!2026' },
    })
    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'StrongCms!2026' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }))

    expect(await screen.findByText('Awaiting Admin Scope Assignment')).toBeInTheDocument()
    expect(await screen.findByText('Account created as Read-Only Viewer')).toBeInTheDocument()
    expect(getInMemoryToken()).toMatch(/^mock-jwt-usr-/)
  })

  it('completes Force Password Change flow and redirects to /', async () => {
    renderAuthSetup('/force-reset')
    fireEvent.change(screen.getByLabelText('Current Temp Password'), {
      target: { value: 'Temp#Admin2026' },
    })
    fireEvent.change(screen.getByLabelText('New Password'), {
      target: { value: 'PermanentAbb!2026' },
    })
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'PermanentAbb!2026' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save & Enter Workspace' }))

    expect(await screen.findByText('Permanent password saved')).toBeInTheDocument()
    expect(getInMemoryToken()).toMatch(/^mock-jwt-/)
  })

  it('toggles Soft Dark Mode', () => {
    renderAuthSetup('/signup')
    fireEvent.click(screen.getByRole('button', { name: /Switch to Soft Dark Mode/i }))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })
})
