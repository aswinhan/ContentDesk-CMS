import * as Tooltip from '@radix-ui/react-tooltip'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { RouterProvider } from 'react-router'
import { AuthProvider } from '@/core/auth/AuthProvider'
import { router } from '@/app/router'
import { ErrorBoundary } from '@/design-system/layout/ErrorBoundary'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <Tooltip.Provider delayDuration={140}>
            <AuthProvider>
              <RouterProvider router={router} />
            </AuthProvider>
          </Tooltip.Provider>
        </QueryClientProvider>
      </MotionConfig>
    </ErrorBoundary>
  )
}
