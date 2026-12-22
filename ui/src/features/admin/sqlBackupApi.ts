import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const backupScheduleSchema = z.object({
  enabled: z.boolean(),
  frequency: z.enum(['Daily', 'Weekly']),
  runTimeIst: z.string(),
  dayOfWeek: z.string(),
  retentionCount: z.number(),
  autoCompression: z.boolean(),
})

export type BackupSchedule = z.infer<typeof backupScheduleSchema>

export const backupRecordSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  type: z.enum(['Automated', 'Manual', 'Restore']),
  sizeMb: z.number(),
  createdAt: z.string(),
  compression: z.string(),
  notes: z.string(),
  status: z.enum(['Verified', 'Completed']),
  sha256: z.string(),
})

export type BackupRecord = z.infer<typeof backupRecordSchema>

export const sqlBackupDashboardSchema = z.object({
  directory: z.string(),
  schedule: backupScheduleSchema,
  history: z.array(backupRecordSchema),
  kpis: z.object({
    lastSuccessLabel: z.string(),
    latestSizeMb: z.number(),
    scheduleSummary: z.string(),
    totalCount: z.number(),
  }),
})

export const BACKUP_FILENAME_REGEX = /^[A-Za-z0-9_-]{1,80}\.bak$/

export function useSqlBackupData() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['admin', 'backups', user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () =>
      apiRequest('/admin/backups', {
        schema: sqlBackupDashboardSchema,
      }),
  })
}

export function useCreateManualBackup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      directory: string
      fileName: string
      notes: string
      compression: boolean
    }) =>
      apiRequest('/admin/backups/manual', {
        method: 'POST',
        body: input,
        schema: z.object({ backup: backupRecordSchema, auditHash: z.string() }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'backups'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export function useSaveBackupSchedule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BackupSchedule) =>
      apiRequest('/admin/backups/schedule', {
        method: 'PUT',
        body: input,
        schema: z.object({ schedule: backupScheduleSchema, auditHash: z.string() }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'backups'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export function useRunScheduledBackupNow() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiRequest('/admin/backups/run-scheduled', {
        method: 'POST',
        schema: z.object({ backup: backupRecordSchema }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'backups'] })
    },
  })
}

export function useRestoreDatabase() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { sourceFileName: string; reason: string; confirmText: string }) =>
      apiRequest('/admin/backups/restore', {
        method: 'POST',
        body: input,
        schema: z.object({ restore: backupRecordSchema, auditHash: z.string() }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'backups'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export function useDeleteBackup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/backups/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'backups'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}
