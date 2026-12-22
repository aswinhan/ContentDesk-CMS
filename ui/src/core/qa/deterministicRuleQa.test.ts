import { describe, expect, it } from 'vitest'
import { runDeterministicRuleQa } from '@/core/qa/deterministicRuleQa'

describe('runDeterministicRuleQa', () => {
  it('detects missing protected engineering symbols (π, λ, Ω, Δ)', () => {
    const violations = runDeterministicRuleQa({
      sourceText: 'Compute flux λ = 2π * ΔR / Ω for drive.',
      targetText: 'Berechnen Sie den Fluss = 2 * R / für den Antrieb.',
    })

    const symbolErrors = violations.filter((v) => v.code === 'ProtectedSymbolMissing')
    expect(symbolErrors).toHaveLength(4)
    expect(symbolErrors.map((v) => v.token)).toEqual(['π', 'λ', 'Ω', 'Δ'])
    expect(symbolErrors.every((v) => v.severity === 'error')).toBe(true)
  })

  it('detects missing and unexpected {var} placeholders', () => {
    const violations = runDeterministicRuleQa({
      sourceText: 'Motor {motorId} exceeded {inertia} limit.',
      targetText: 'Motor {motorId} überschritt {unknownVar} Limit.',
    })

    const placeholderErrors = violations.filter((v) => v.code === 'PlaceholderMismatch')
    expect(placeholderErrors).toHaveLength(2)
    expect(placeholderErrors.map((v) => v.token)).toEqual(['{inertia}', '{unknownVar}'])
    expect(placeholderErrors.every((v) => v.severity === 'error')).toBe(true)
  })

  it('validates HTML tag stack parity and catches tag mismatches', () => {
    const countMismatch = runDeterministicRuleQa({
      sourceText: '<strong>Warning:</strong> Check <em>torque</em>.',
      targetText: '<strong>Warnung:</strong> Prüfen Sie torque.',
    })
    expect(countMismatch.some((v) => v.code === 'HtmlTagMismatch' && v.severity === 'error')).toBe(
      true,
    )

    const tagNameMismatch = runDeterministicRuleQa({
      sourceText: '<strong>Warning</strong>',
      targetText: '<em>Warnung</em>',
    })
    expect(
      tagNameMismatch.some((v) => v.code === 'HtmlTagMismatch' && v.severity === 'error'),
    ).toBe(true)
  })

  it('flags MaxLengthExceeded strictly as Warning (non-blocking)', () => {
    const violations = runDeterministicRuleQa({
      sourceText: 'Save',
      targetText: 'Änderungen jetzt speichern',
      maxLength: 10,
    })

    expect(violations).toHaveLength(1)
    expect(violations[0]?.code).toBe('MaxLengthExceeded')
    expect(violations[0]?.severity).toBe('warning')
  })

  it('returns zero violations when all protected tokens, tags, numbers, and length pass', () => {
    const violations = runDeterministicRuleQa({
      sourceText: 'Set <strong>λ</strong> = 2π with {inertia} at 50 Hz.',
      targetText: 'Stellen Sie <strong>λ</strong> = 2π mit {inertia} bei 50 Hz ein.',
      maxLength: 80,
    })

    expect(violations).toEqual([])
  })
})
