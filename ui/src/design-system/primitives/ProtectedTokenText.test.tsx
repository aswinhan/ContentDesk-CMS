// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import * as Tooltip from '@radix-ui/react-tooltip'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ProtectedTokenText } from '@/design-system/primitives/ProtectedTokenText'

afterEach(() => {
  cleanup()
})

describe('ProtectedTokenText', () => {
  it('renders protected math symbols, placeholders, and HTML tags inside monospace chips', () => {
    render(
      <Tooltip.Provider>
        <ProtectedTokenText text="Flux λ = 2π with {inertia} and <strong>OK</strong>" />
      </Tooltip.Provider>,
    )

    expect(screen.getByText('λ')).toBeInTheDocument()
    expect(screen.getByText('2π')).toBeInTheDocument()
    expect(screen.getByText('{inertia}')).toBeInTheDocument()
    expect(screen.getByText('<strong>')).toBeInTheDocument()
    expect(screen.getByText('</strong>')).toBeInTheDocument()

    const lambdaChip = screen.getByText('λ').closest('span.font-mono')
    expect(lambdaChip).toBeInTheDocument()
  })
})
