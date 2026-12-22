// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { AuthProvider, RequirePermission, RequireScope, useAuth } from '@/core/auth/AuthProvider'
import { setInMemoryToken } from '@/core/api/httpClient'
import { handlers } from '@/mocks/handlers'

const server = setupServer(...handlers)

beforeAll(() => {
  server.listen()
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  setInMemoryToken(null)
})

afterAll(() => {
  server.close()
})

function ScopeHarness() {
  const { signIn, user } = useAuth()
  return (
    <div>
      <button
        type="button"
        onClick={() => void signIn('john.doe@in.abb.com', 'ABB@ContentDesk2026')}
      >
        Sign In Dev
      </button>
      {user && <span data-testid="signed-in-user">{user.name}</span>}
      <RequirePermission permission="statictext.write" fallback={<span>No Edit</span>}>
        <span>Can Edit</span>
      </RequirePermission>
      <RequirePermission permission="admin.rbac" fallback={<span>Admin Denied</span>}>
        <span>Admin Allowed</span>
      </RequirePermission>
      <RequireScope projectId="proj-zelda" environmentId="env-zelda-dev">
        <span>Zelda Dev Allowed</span>
      </RequireScope>
      <RequireScope
        projectId="proj-zelda"
        environmentId="env-zelda-prod-v2"
        fallback={<span>Prod Blocked</span>}
      >
        <span>Zelda Prod Allowed</span>
      </RequireScope>
      <RequireScope projectId="proj-servo" fallback={<span>Servo Blocked</span>}>
        <span>Servo Allowed</span>
      </RequireScope>
    </div>
  )
}

describe('RequirePermission & RequireScope', () => {
  it('enforces RBAC permissions and project/environment scope isolation for Dev John', async () => {
    render(
      <AuthProvider>
        <ScopeHarness />
      </AuthProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Sign In Dev' }))
    await waitFor(() => {
      expect(screen.getByTestId('signed-in-user')).toHaveTextContent('John Doe')
    })

    expect(screen.getByText('Can Edit')).toBeInTheDocument()
    expect(screen.queryByText('Admin Allowed')).not.toBeInTheDocument()
    expect(screen.getByText('Admin Denied')).toBeInTheDocument()

    expect(screen.getByText('Zelda Dev Allowed')).toBeInTheDocument()
    expect(screen.queryByText('Zelda Prod Allowed')).not.toBeInTheDocument()
    expect(screen.getByText('Prod Blocked')).toBeInTheDocument()
    expect(screen.queryByText('Servo Allowed')).not.toBeInTheDocument()
    expect(screen.getByText('Servo Blocked')).toBeInTheDocument()
  })
})
