import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'

export const excelConflictPreviewSchema = z.object({
  id: z.string(),
  keyPath: z.string(),
  locale: z.string(),
  beforeLabel: z.string(),
  afterLabel: z.string(),
  existingValue: z.string(),
  incomingValue: z.string(),
  maxLength: z.number(),
  symbolsVerified: z.array(z.string()),
  defaultDecision: z.enum(['pending', 'keep_db', 'overwrite']),
})

export type ExcelConflictPreview = z.infer<typeof excelConflictPreviewSchema>

export const excelValidateResponseSchema = z.object({
  sessionId: z.string(),
  fileName: z.string(),
  fileSizeLabel: z.string(),
  totalRows: z.number(),
  enUsVerified: z.boolean(),
  breakdown: z.object({
    newKeys: z.number(),
    identicalSkipped: z.number(),
    modifiedConflicts: z.number(),
    deletedCount: z.number(),
  }),
  estimatedCharsPerSegment: z.number(),
  conflicts: z.array(excelConflictPreviewSchema),
})

export type ExcelValidateResponse = z.infer<typeof excelValidateResponseSchema>

export const excelDryRunResponseSchema = z.object({
  valid: z.boolean(),
  summary: z.string(),
  warningsCount: z.number(),
})

export type ExcelDryRunResponse = z.infer<typeof excelDryRunResponseSchema>

export const excelCommitResponseSchema = z.object({
  batchId: z.string(),
  insertedCount: z.number(),
  skippedCount: z.number(),
  overwrittenCount: z.number(),
  keptDbCount: z.number(),
  deletedCount: z.number(),
  aiJobId: z.string().optional(),
  aiQueuedSegments: z.number(),
})

export type ExcelCommitResponse = z.infer<typeof excelCommitResponseSchema>

export interface CommitExcelImportInput {
  sessionId: string
  projectId: string
  environmentId: string
  containerId: string
  resolutions: Array<{
    id: string
    keyPath: string
    locale: string
    decision: 'keep_db' | 'overwrite'
    incomingValue: string
  }>
  aiAutoTranslate: boolean
  selectedLocales: string[]
  hotfixReason?: string
}

export function useCommitExcelImport() {
  return useMutation({
    mutationFn: (input: CommitExcelImportInput) =>
      apiRequest('/excel-import/commit', {
        method: 'POST',
        body: input,
        schema: excelCommitResponseSchema,
      }),
  })
}

export interface ValidateExcelInput {
  projectId: string
  environmentId: string
  containerId: string
  fileName: string
  fileSizeBytes: number
  hasEnUsColumn: boolean
  hasDuplicateKeys: boolean
  totalRows?: number
}

export interface DryRunExcelInput {
  sessionId: string
  projectId: string
  environmentId: string
  containerId: string
  aiAutoTranslate: boolean
  selectedLocales: string[]
}

export function useValidateExcelImport() {
  return useMutation({
    mutationFn: (input: ValidateExcelInput) =>
      apiRequest('/excel-import/validate', {
        method: 'POST',
        body: input,
        schema: excelValidateResponseSchema,
      }),
  })
}

export function useDryRunExcelImport() {
  return useMutation({
    mutationFn: (input: DryRunExcelInput) =>
      apiRequest('/excel-import/dry-run', {
        method: 'POST',
        body: input,
        schema: excelDryRunResponseSchema,
      }),
  })
}

export function formatLocaleUnderscore(locale: string): string {
  return locale.replace('-', '_')
}

export function buildSampleTemplateContent(containerSlug: string, locales: string[]): string {
  const underscoreLocales = locales.map(formatLocaleUnderscore)
  const headers = ['Key', 'en_US', ...underscoreLocales]
  const sampleRows = [
    [
      `${containerSlug.replace(/-/g, '.')}.header.title`,
      'Drive Sizing Wizard',
      ...underscoreLocales.map(() => ''),
    ],
    [
      `${containerSlug.replace(/-/g, '.')}.torque.formula_hint`,
      'Calculate rotor flux λ = 2π · {inertia} in wizard.',
      ...underscoreLocales.map(() => ''),
    ],
  ]

  const escapeCsvCell = (cell: string) => {
    if (cell.includes(',') || cell.includes('"') || cell.includes('\n')) {
      return `"${cell.replace(/"/g, '""')}"`
    }
    return cell
  }

  return [headers, ...sampleRows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n')
}

export function triggerSampleTemplateDownload(containerSlug: string, locales: string[]): void {
  const csvContent = '\uFEFF' + buildSampleTemplateContent(containerSlug, locales)
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${containerSlug}_sample_template.xlsx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
