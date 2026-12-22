// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import * as Tooltip from '@radix-ui/react-tooltip'
import { MotionConfig } from 'motion/react'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { getInMemoryToken, setInMemoryToken } from '@/core/api/httpClient'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { handlers } from '@/mocks/handlers'
import { SignInPage } from '@/features/auth/SignInPage'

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

function renderSignIn() {
  return render(
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/signin']}>
            <Routes>
              <Route path="/signin" element={<SignInPage />} />
              <Route path="/" element={<div data-testid="dashboard-route">Dashboard</div>} />
              <Route path="/force-reset" element={<div data-testid="force-reset-route">Force Reset</div>} />
              <Route path="/signup" element={<div data-testid="signup-route">Sign Up</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </Tooltip.Provider>
    </MotionConfig>,
  )
}

describe('SignInPage (Screen 01)', () => {
  it('renders brand, heading, internal auth badge, and zero external SSO buttons', () => {
    renderSignIn()
    expect(screen.getByText('ContentDesk CMS')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(screen.getByText('Internal Database Auth • @in.abb.com Only')).toBeInTheDocument()
    expect(screen.queryByText(/Google/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/GitHub/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Microsoft/i)).not.toBeInTheDocument()
  })

  it('rejects non-@in.abb.com email addresses with inline soft-red error', async () => {
    renderSignIn()
    const emailInput = screen.getByLabelText('Company Email')
    fireEvent.change(emailInput, { target: { value: 'user@gmail.com' } })
    fireEvent.blur(emailInput)

    expect(
      await screen.findByText('Only @in.abb.com corporate accounts are permitted.'),
    ).toBeInTheDocument()
  })

  it('averts Huddle characters on password focus and peeks when Show Password is toggled', () => {
    renderSignIn()
    const stage = screen.getByTestId('huddle-character-stage')
    expect(stage).toHaveAttribute('data-averted', 'false')
    expect(stage).toHaveAttribute('data-peeking', 'false')

    const passwordInput = screen.getByLabelText('Workspace Password')
    fireEvent.focus(passwordInput)
    expect(stage).toHaveAttribute('data-averted', 'true')

    const toggleBtn = screen.getByRole('button', { name: 'Show password' })
    fireEvent.click(toggleBtn)
    expect(passwordInput).toHaveAttribute('type', 'text')
    expect(stage).toHaveAttribute('data-peeking', 'true')
  })

  it('shows inline error banner and toast on 401 invalid credentials', async () => {
    renderSignIn()
    fireEvent.change(screen.getByLabelText('Company Email'), {
      target: { value: 'aswin.rajan@in.abb.com' },
    })
    fireEvent.change(screen.getByLabelText('Workspace Password'), {
      target: { value: 'wrong-password' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    const matches = await screen.findAllByText('Invalid @in.abb.com email or workspace password.')
    expect(matches.length).toBeGreaterThanOrEqual(2)
    expect(await screen.findByText('Authentication failed')).toBeInTheDocument()
  })

  it('opens and dismisses Admin-Assisted Password Reset popover', async () => {
    renderSignIn()
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    expect(await screen.findByText('Admin-Assisted Password Reset')).toBeInTheDocument()
    expect(
      screen.getByText(/Self-service email reset is disabled/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    await waitFor(() => {
      expect(screen.queryByText('Admin-Assisted Password Reset')).not.toBeInTheDocument()
    })
  })

  it('toggles Light and Soft Dark Mode', () => {
    renderSignIn()
    const toggleBtn = screen.getByRole('button', { name: /Switch to Soft Dark Mode/i })
    fireEvent.click(toggleBtn)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('stores JWT in memory and redirects to /force-reset when mustChangePassword=true', async () => {
    renderSignIn()
    fireEvent.click(screen.getByRole('button', { name: /Mock Test Accounts \(MSW\)/i }))
    fireEvent.click(screen.getByRole('button', { name: /william\.shakespeare@in\.abb\.com/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByTestId('force-reset-route')).toBeInTheDocument()
    expect(getInMemoryToken()).toMatch(/^mock-jwt-usr-william-/)
  })

  it('stores JWT in memory and redirects to / on valid Admin sign-in', async () => {
    renderSignIn()
    fireEvent.change(screen.getByLabelText('Company Email'), {
      target: { value: 'aswin.rajan@in.abb.com' },
    })
    fireEvent.change(screen.getByLabelText('Workspace Password'), {
      target: { value: 'ABB@ContentDesk2026' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByTestId('dashboard-route')).toBeInTheDocument()
    expect(getInMemoryToken()).toMatch(/^mock-jwt-usr-aswin-/)
  })
})
