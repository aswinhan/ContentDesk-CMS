import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { PillButton } from '@/design-system/primitives/PillButton'

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message }
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ContentDesk UI ErrorBoundary:', error, info)
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
          <div className="flex max-w-md flex-col items-center gap-4 rounded-[24px] border border-border-subtle bg-surface p-8 text-center shadow-[var(--shadow-modal)]">
            <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-brand-soft text-primary">
              <AlertTriangle className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h1 className="text-[18px] font-semibold text-text-primary">
              Something went wrong in the workspace
            </h1>
            <p className="text-[13px] text-text-secondary">{this.state.message}</p>
            <PillButton
              variant="primary"
              leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => window.location.reload()}
            >
              Reload Workspace
            </PillButton>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
