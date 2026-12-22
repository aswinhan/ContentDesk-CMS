export type QaSeverity = 'error' | 'warning'

export interface QaViolation {
  code:
    | 'ProtectedSymbolMissing'
    | 'PlaceholderMismatch'
    | 'HtmlTagMismatch'
    | 'ForbiddenGlossaryTerm'
    | 'NumericLiteralMismatch'
    | 'MaxLengthExceeded'
  severity: QaSeverity
  message: string
  token?: string
}

export interface RuleQaInput {
  sourceText: string
  targetText: string
  maxLength?: number
  forbiddenTerms?: string[]
}

const PROTECTED_SYMBOLS = ['π', 'λ', 'Ω', 'Δ', '±', '≤', '≥', '°'] as const

function extractPlaceholders(text: string): string[] {
  const matches = text.match(/\{\{[^}]+\}\}|\{[a-zA-Z0-9_.-]+\}|%[sdif]/g)
  return matches ? [...matches].sort() : []
}

function extractHtmlTags(text: string): string[] {
  const matches = text.match(/<\/?[a-zA-Z][a-zA-Z0-9]*\b[^>]*>/g)
  return matches ? matches.map((t) => t.replace(/\s+/g, ' ').trim()) : []
}

function extractNumbers(text: string): string[] {
  const matches = text.match(/\b\d+(?:[.,]\d+)?\b/g)
  return matches ? [...matches].sort() : []
}

export function runDeterministicRuleQa(input: RuleQaInput): QaViolation[] {
  const violations: QaViolation[] = []
  const { sourceText, targetText, maxLength, forbiddenTerms = [] } = input

  if (!targetText.trim()) {
    return violations
  }

  // 1. Protected math/engineering symbols (π, λ, Ω, Δ, ±, ≤, ≥, °)
  for (const sym of PROTECTED_SYMBOLS) {
    const srcCount = sourceText.split(sym).length - 1
    const tgtCount = targetText.split(sym).length - 1
    if (srcCount > 0 && tgtCount < srcCount) {
      violations.push({
        code: 'ProtectedSymbolMissing',
        severity: 'error',
        token: sym,
        message: `Protected engineering symbol "${sym}" is missing or altered in target translation.`,
      })
    }
  }

  // 2. Placeholders ({var}, {{var}}, %d, %s)
  const srcPlaceholders = extractPlaceholders(sourceText)
  const tgtPlaceholders = extractPlaceholders(targetText)
  for (const ph of srcPlaceholders) {
    if (!tgtPlaceholders.includes(ph)) {
      violations.push({
        code: 'PlaceholderMismatch',
        severity: 'error',
        token: ph,
        message: `Required placeholder ${ph} from en-US source is missing.`,
      })
    }
  }
  for (const ph of tgtPlaceholders) {
    if (!srcPlaceholders.includes(ph)) {
      violations.push({
        code: 'PlaceholderMismatch',
        severity: 'error',
        token: ph,
        message: `Unexpected placeholder ${ph} not present in en-US source.`,
      })
    }
  }

  // 3. HTML tag stack parity
  const srcTags = extractHtmlTags(sourceText)
  const tgtTags = extractHtmlTags(targetText)
  if (srcTags.length !== tgtTags.length) {
    violations.push({
      code: 'HtmlTagMismatch',
      severity: 'error',
      message: `HTML tag count mismatch (expected ${srcTags.length}, found ${tgtTags.length}).`,
    })
  } else {
    for (let i = 0; i < srcTags.length; i++) {
      if (srcTags[i] !== tgtTags[i]) {
        violations.push({
          code: 'HtmlTagMismatch',
          severity: 'error',
          token: tgtTags[i],
          message: `HTML tag "${tgtTags[i]}" does not match source tag "${srcTags[i]}".`,
        })
        break
      }
    }
  }

  // 4. Forbidden glossary terms
  const lowerTarget = targetText.toLowerCase()
  for (const term of forbiddenTerms) {
    if (term && lowerTarget.includes(term.toLowerCase())) {
      violations.push({
        code: 'ForbiddenGlossaryTerm',
        severity: 'error',
        token: term,
        message: `Forbidden glossary term "${term}" detected.`,
      })
    }
  }

  // 5. Numeric literals parity
  const srcNums = extractNumbers(sourceText)
  const tgtNums = extractNumbers(targetText)
  for (const num of srcNums) {
    if (!tgtNums.includes(num)) {
      violations.push({
        code: 'NumericLiteralMismatch',
        severity: 'error',
        token: num,
        message: `Numeric value "${num}" from source is missing or altered.`,
      })
    }
  }

  // 6. MaxLengthExceeded (Warning only, never blocks save)
  if (maxLength !== undefined && targetText.length > maxLength) {
    violations.push({
      code: 'MaxLengthExceeded',
      severity: 'warning',
      message: `Target length (${targetText.length}) exceeds recommended limit (${maxLength}).`,
    })
  }

  return violations
}
