import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Database,
  Download,
  HardDriveDownload,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { RequirePermission } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { CharcoalFilterBar } from '@/design-system/primitives/CharcoalFilterBar'
import { EmptyStateCard } from '@/design-system/primitives/EmptyStateCard'
import { PastelKpiCard } from '@/design-system/primitives/PastelKpiCard'
import { PillButton } from '@/design-system/primitives/PillButton'
import { RoundedModal } from '@/design-system/primitives/RoundedModal'
import { SkeletonShimmer } from '@/design-system/primitives/SkeletonShimmer'
import { SpringSwitch } from '@/design-system/primitives/SpringSwitch'
import { cn } from '@/design-system/utils/cn'
import {
  BACKUP_FILENAME_REGEX,
  useCreateManualBackup,
  useDeleteBackup,
  useRestoreDatabase,
  useRunScheduledBackupNow,
  useSaveBackupSchedule,
  useSqlBackupData,
  type BackupRecord,
  type BackupSchedule,
} from '@/features/admin/sqlBackupApi'

type HistoryFilter = 'all' | 'Automated' | 'Manual' | 'Restore'

function SqlBackupContent() {
  const pushToast = useUiShellStore((s) => s.pushToast)
  const backupQuery = useSqlBackupData()
  const createManualMutation = useCreateManualBackup()
  const saveScheduleMutation = useSaveBackupSchedule()
  const runScheduledMutation = useRunScheduledBackupNow()
  const restoreMutation = useRestoreDatabase()
  const deleteMutation = useDeleteBackup()

  // Manual backup form
  const [directoryOverride, setDirectory] = useState<string | null>(null)
  const [customFileName, setCustomFileName] = useState('')
  const [backupNotes, setBackupNotes] = useState('')
  const [zstdCompression, setZstdCompression] = useState(true)

  // Scheduler form
  const [scheduleDraftOverride, setScheduleDraftOverride] = useState<BackupSchedule | null>(null)

  // Restore form
  const [restoreSource, setRestoreSource] = useState<'existing' | 'upload'>('existing')
  const [selectedSnapshotFileOverride, setSelectedSnapshotFile] = useState<string | null>(null)
  const [uploadedArchiveName, setUploadedArchiveName] = useState('')
  const [restoreReason, setRestoreReason] = useState('')
  const [restoreModalOpen, setRestoreModalOpen] = useState(false)
  const [restoreConfirmText, setRestoreConfirmText] = useState('')

  // History filter
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all')
  const [historySearch, setHistorySearch] = useState('')

  const directory = directoryOverride ?? backupQuery.data?.directory ?? '/var/backups/contentdesk'
  const scheduleDraft = scheduleDraftOverride ?? backupQuery.data?.schedule ?? {
    enabled: true,
    frequency: 'Daily',
    runTimeIst: '02:00 AM',
    dayOfWeek: 'Sunday',
    retentionCount: 7,
    autoCompression: true,
  }
  const setScheduleDraft = (
    updater: BackupSchedule | ((prev: BackupSchedule) => BackupSchedule),
  ) => {
    setScheduleDraftOverride((prev) =>
      typeof updater === 'function' ? updater(prev ?? scheduleDraft) : updater,
    )
  }
  const selectedSnapshotFile =
    selectedSnapshotFileOverride ?? backupQuery.data?.history[0]?.fileName ?? ''

  const trimmedFileName = customFileName.trim()
  const fileNameInvalid =
    trimmedFileName.length > 0 && !BACKUP_FILENAME_REGEX.test(trimmedFileName)

  const history = backupQuery.data?.history ?? []
  const counts = useMemo(
    () => ({
      all: history.length,
      Automated: history.filter((h) => h.type === 'Automated').length,
      Manual: history.filter((h) => h.type === 'Manual').length,
      Restore: history.filter((h) => h.type === 'Restore').length,
    }),
    [history],
  )

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase()
    return history.filter((item) => {
      if (historyFilter !== 'all' && item.type !== historyFilter) return false
      if (!q) return true
      return (
        item.fileName.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        item.sha256.toLowerCase().includes(q)
      )
    })
  }, [history, historyFilter, historySearch])

  const handleCreateManualBackup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (fileNameInvalid) return
    try {
      const res = await createManualMutation.mutateAsync({
        directory,
        fileName: trimmedFileName,
        notes: backupNotes,
        compression: zstdCompression,
      })
      pushToast({
        title: 'Manual .bak snapshot created',
        description: `${res.backup.fileName} (${res.backup.sizeMb} MB) verified on storage.`,
        tone: 'success',
      })
      setCustomFileName('')
      setBackupNotes('')
    } catch (err) {
      pushToast({
        title: 'Backup failed',
        description: err instanceof Error ? err.message : 'Check filename and try again.',
        tone: 'error',
      })
    }
  }

  const handleSaveSchedule = async () => {
    try {
      const res = await saveScheduleMutation.mutateAsync(scheduleDraft)
      pushToast({
        title: 'Backup schedule saved',
        description: `${res.schedule.frequency} @ ${res.schedule.runTimeIst} (keep last ${res.schedule.retentionCount}).`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Could not save schedule',
        description: err instanceof Error ? err.message : 'Try again.',
        tone: 'error',
      })
    }
  }

  const handleRunScheduledNow = async () => {
    try {
      const res = await runScheduledMutation.mutateAsync()
      pushToast({
        title: 'Scheduled backup completed',
        description: `Created ${res.backup.fileName} (${res.backup.sizeMb} MB).`,
        tone: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Scheduled run failed',
        description: err instanceof Error ? err.message : 'Try again.',
        tone: 'error',
      })
    }
  }

  const handleConfirmRestore = async () => {
    const sourceFileName =
      restoreSource === 'existing' ? selectedSnapshotFile : uploadedArchiveName
    if (!sourceFileName || !restoreReason.trim() || restoreConfirmText.trim() !== 'RESTORE') return

    try {
      const res = await restoreMutation.mutateAsync({
        sourceFileName,
        reason: restoreReason.trim(),
        confirmText: restoreConfirmText.trim(),
      })
      pushToast({
        title: 'Database restore completed',
        description: `[ContentDeskDb] restored from ${res.restore.fileName}.`,
        tone: 'warning',
      })
      setRestoreModalOpen(false)
      setRestoreConfirmText('')
      setRestoreReason('')
    } catch (err) {
      pushToast({
        title: 'Restore failed',
        description: err instanceof Error ? err.message : 'Verify snapshot and try again.',
        tone: 'error',
      })
    }
  }

  const handleDownloadBak = (record: BackupRecord) => {
    const content = `ContentDeskDb SQL Backup Manifest\nFile: ${record.fileName}\nSHA-256: ${record.sha256}\nCompression: ${record.compression}\nCreated: ${record.createdAt}\n`
    const blob = new Blob([content], { type: 'application/octet-stream' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = record.fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    pushToast({
      title: `Downloading ${record.fileName}`,
      tone: 'info',
    })
  }

  const handleDeleteBackup = async (record: BackupRecord) => {
    try {
      await deleteMutation.mutateAsync(record.id)
      pushToast({
        title: `Deleted ${record.fileName}`,
        description: 'Action recorded to SHA-256 Activity Audit Trail.',
        tone: 'info',
      })
    } catch (err) {
      pushToast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Try again.',
        tone: 'error',
      })
    }
  }

  if (backupQuery.isLoading || !backupQuery.data) {
    return (
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-10">
        <SkeletonShimmer className="h-10 w-80 rounded-[12px]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
          <SkeletonShimmer className="h-32 rounded-[20px]" />
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <SkeletonShimmer className="h-[380px] rounded-[20px]" />
          <SkeletonShimmer className="h-[380px] rounded-[20px]" />
        </div>
      </div>
    )
  }

  const { kpis } = backupQuery.data
  const restoreTargetFile =
    restoreSource === 'existing' ? selectedSnapshotFile : uploadedArchiveName

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 pb-14"
    >
      {/* Page Header */}
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-3xl flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-bold tracking-tight text-text-primary">
              SQL Server Database Backup &amp; Restore
            </h1>
            <span
              data-testid="auto-backup-status-pill"
              className="tabular-nums inline-flex h-7 items-center gap-2 rounded-full bg-kpi-mint-bg px-3 text-[12px] font-semibold text-kpi-mint-text"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-status-published" />
              {scheduleDraft.enabled
                ? `Auto-Backup Active (${scheduleDraft.frequency} ${scheduleDraft.runTimeIst})`
                : 'Auto-Backup Paused'}
            </span>
          </div>
          <p className="text-[14px] text-text-secondary">
            Create compressed ZSTD{' '}
            <code className="font-mono text-[12.5px] text-text-primary">.bak</code> snapshots
            manually, configure Daily or Weekly SQL Server schedules, and execute audited restores for{' '}
            <code className="font-mono text-[12.5px] text-text-primary">ContentDeskDb</code>.
          </p>
        </div>

        <PillButton
          variant="secondary"
          size="md"
          leftIcon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() => void backupQuery.refetch()}
        >
          Refresh
        </PillButton>
      </section>

      {/* 4-Column Pastel KPI Strip */}
      <section
        aria-label="Database Backup Metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <PastelKpiCard
          slot="mint"
          label="Last Successful Backup"
          value={kpis.lastSuccessLabel}
          subtitle="Automated Daily • Verified on storage"
          icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="sky"
          label="Latest Snapshot Size"
          value={`${kpis.latestSizeMb} MB`}
          subtitle="Compressed ZSTD .bak • ContentDeskDb"
          icon={<Database className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="cream"
          label="Automated Schedule"
          value={kpis.scheduleSummary}
          subtitle={`Keep last ${scheduleDraft.retentionCount} backups`}
          icon={<CalendarClock className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="peach"
          label="Total Recorded Backups"
          value={kpis.totalCount}
          subtitle="Audited snapshot ledger"
          icon={<HardDriveDownload className="h-5 w-5" strokeWidth={1.75} />}
        />
      </section>

      {/* Top 2-Column Operational Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left Card: Create Manual .bak Snapshot */}
        <section
          aria-labelledby="manual-backup-title"
          className="flex flex-col justify-between gap-5 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
        >
          <form onSubmit={handleCreateManualBackup} className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-primary">
                <HardDriveDownload className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div>
                <h2 id="manual-backup-title" className="text-[18px] font-semibold text-text-primary">
                  Create Manual .bak Snapshot
                </h2>
                <p className="text-[13px] text-text-secondary">
                  Generates a full SQL Server snapshot (FORMAT, INIT) on Linux container shared mount.
                </p>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">
                Target Backup Directory
              </span>
              <input
                type="text"
                aria-label="Target Backup Directory"
                value={directory}
                onChange={(e) => setDirectory(e.target.value)}
                className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[13px] text-text-primary focus:border-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">
                Custom File Name (Optional)
              </span>
              <input
                type="text"
                aria-label="Custom File Name"
                value={customFileName}
                onChange={(e) => setCustomFileName(e.target.value)}
                placeholder="ContentDeskDb_20261218_pre_release.bak"
                className={cn(
                  'h-11 rounded-[12px] border bg-surface-subtle px-3 font-mono text-[13px] text-text-primary focus:outline-none',
                  fileNameInvalid
                    ? 'border-primary ring-2 ring-primary/20'
                    : 'border-border-subtle focus:border-primary',
                )}
              />
              {fileNameInvalid ? (
                <span
                  data-testid="filename-validation-error"
                  className="text-[12px] font-semibold text-primary"
                >
                  Invalid filename: only letters, numbers, underscores, hyphens ending in .bak
                  (no path traversal like ../).
                </span>
              ) : (
                <span className="text-[12px] text-text-secondary">
                  Leave blank to auto-generate{' '}
                  <code className="font-mono text-text-primary">
                    {'{DbName}_{yyyyMMdd_HHmmss}.bak'}
                  </code>
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">
                Backup Notes (Optional)
              </span>
              <input
                type="text"
                aria-label="Backup Notes"
                value={backupNotes}
                onChange={(e) => setBackupNotes(e.target.value)}
                placeholder="Pre-deployment snapshot before Zelda prod-v2 switch"
                className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary focus:border-primary focus:outline-none"
              />
            </label>

            <div className="flex items-center justify-between gap-3 rounded-[14px] bg-surface-subtle p-3.5">
              <span className="text-[13px] font-semibold text-text-primary">
                Enable ZSTD (LEVEL=LOW) Compression
              </span>
              <SpringSwitch
                checked={zstdCompression}
                onCheckedChange={setZstdCompression}
                aria-label="Enable ZSTD Compression"
              />
            </div>

            <div className="flex justify-end pt-1">
              <PillButton
                type="submit"
                variant="primary"
                size="md"
                loading={createManualMutation.isPending}
                disabled={fileNameInvalid}
                data-testid="create-bak-btn"
              >
                Create .bak Backup
              </PillButton>
            </div>
          </form>
        </section>

        {/* Right Card: Automated Backup Scheduler */}
        <section
          aria-labelledby="scheduler-title"
          className="flex flex-col justify-between gap-5 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-kpi-mint-bg text-kpi-mint-text">
                  <CalendarClock className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 id="scheduler-title" className="text-[18px] font-semibold text-text-primary">
                    Automated Backup Scheduler (Daily / Weekly)
                  </h2>
                  <p className="text-[13px] text-text-secondary">
                    Configure unattended SQL Server snapshots and retention pruning.
                  </p>
                </div>
              </div>
              <SpringSwitch
                checked={scheduleDraft.enabled}
                onCheckedChange={(enabled) => setScheduleDraft((p) => ({ ...p, enabled }))}
                aria-label="Automated Schedule Master Toggle"
              />
            </div>

            {/* Frequency Segmented Pill Bar */}
            <div
              role="group"
              aria-label="Backup Frequency"
              className="grid grid-cols-2 gap-1 rounded-full border border-border-subtle bg-surface-subtle p-1"
            >
              {(['Daily', 'Weekly'] as const).map((freq) => {
                const active = scheduleDraft.frequency === freq
                return (
                  <button
                    key={freq}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setScheduleDraft((p) => ({ ...p, frequency: freq }))}
                    className={cn(
                      'h-9 cursor-pointer rounded-full text-[13px] font-semibold transition-all duration-150',
                      active
                        ? 'bg-chip-active-bg text-chip-active-text'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {freq}
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-primary">
                  Run Time (IST)
                </span>
                <select
                  aria-label="Run Time (IST)"
                  value={scheduleDraft.runTimeIst}
                  onChange={(e) =>
                    setScheduleDraft((p) => ({ ...p, runTimeIst: e.target.value }))
                  }
                  className="tabular-nums h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary focus:border-primary focus:outline-none"
                >
                  <option value="02:00 AM">02:00 AM</option>
                  <option value="03:00 AM">03:00 AM</option>
                  <option value="04:00 AM">04:00 AM</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-secondary">
                  Day of Week (Weekly)
                </span>
                <select
                  aria-label="Day of Week"
                  disabled={scheduleDraft.frequency === 'Daily'}
                  value={scheduleDraft.dayOfWeek}
                  onChange={(e) =>
                    setScheduleDraft((p) => ({ ...p, dayOfWeek: e.target.value }))
                  }
                  className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-text-muted"
                >
                  <option value="Sunday">Sunday</option>
                  <option value="Saturday">Saturday</option>
                  <option value="Wednesday">Wednesday</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-primary">
                  Retention Policy
                </span>
                <select
                  aria-label="Retention Policy"
                  value={scheduleDraft.retentionCount}
                  onChange={(e) =>
                    setScheduleDraft((p) => ({ ...p, retentionCount: Number(e.target.value) }))
                  }
                  className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 text-[13.5px] text-text-primary focus:border-primary focus:outline-none"
                >
                  <option value={4}>Keep last 4 backups</option>
                  <option value={7}>Keep last 7 backups</option>
                  <option value={14}>Keep last 14 backups</option>
                  <option value={30}>Keep last 30 backups</option>
                </select>
              </label>

              <div className="flex items-end">
                <div className="flex h-11 w-full items-center justify-between rounded-[12px] border border-border-subtle bg-surface-subtle px-3">
                  <span className="text-[13px] font-semibold text-text-primary">
                    Auto-Compression
                  </span>
                  <SpringSwitch
                    checked={scheduleDraft.autoCompression}
                    onCheckedChange={(autoCompression) =>
                      setScheduleDraft((p) => ({ ...p, autoCompression }))
                    }
                    aria-label="Auto-Compression"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-[14px] bg-kpi-mint-bg p-3.5 text-[12.5px] font-medium text-kpi-mint-text">
              Next automatic snapshot:{' '}
              <strong className="font-semibold">
                {scheduleDraft.frequency === 'Daily'
                  ? `Tomorrow, ${scheduleDraft.runTimeIst} IST`
                  : `${scheduleDraft.dayOfWeek}, ${scheduleDraft.runTimeIst} IST`}
              </strong>{' '}
              • Old snapshots auto-pruned beyond {scheduleDraft.retentionCount} backups.
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <PillButton
              variant="secondary"
              size="md"
              leftIcon={<Play className="h-4 w-4" strokeWidth={1.75} />}
              loading={runScheduledMutation.isPending}
              onClick={() => void handleRunScheduledNow()}
            >
              Run Scheduled Job Now
            </PillButton>
            <PillButton
              variant="secondary"
              size="md"
              loading={saveScheduleMutation.isPending}
              onClick={() => void handleSaveSchedule()}
              className="border-primary text-primary hover:bg-brand-soft"
            >
              Save Schedule
            </PillButton>
          </div>
        </section>
      </div>

      {/* Middle Full-Width Card: Restore Database from .bak Snapshot */}
      <section
        aria-labelledby="restore-db-title"
        className="flex flex-col gap-5 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-primary">
              <RotateCcw className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <h2 id="restore-db-title" className="text-[18px] font-semibold text-text-primary">
              Restore Database from .bak Snapshot
            </h2>
          </div>
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-[12px] font-semibold text-brand-soft-text">
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
            Destructive Operation
          </span>
        </div>

        <div className="flex items-start gap-3 rounded-[14px] border-l-4 border-primary bg-brand-soft p-4 text-brand-soft-text">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} />
          <p className="text-[13px] leading-relaxed">
            <strong>Warning:</strong> Restoring overwrites{' '}
            <code className="font-mono font-semibold">[ContentDeskDb]</code> using{' '}
            <code className="font-mono font-semibold">SINGLE_USER WITH ROLLBACK IMMEDIATE</code> and{' '}
            <code className="font-mono font-semibold">WITH REPLACE</code>. Uncommitted transactions
            will be rolled back.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            <div
              role="group"
              aria-label="Restore Source"
              className="grid grid-cols-2 gap-1 rounded-full border border-border-subtle bg-surface-subtle p-1"
            >
              <button
                type="button"
                aria-pressed={restoreSource === 'existing'}
                onClick={() => setRestoreSource('existing')}
                className={cn(
                  'h-9 cursor-pointer rounded-full text-[13px] font-semibold transition-all',
                  restoreSource === 'existing'
                    ? 'bg-chip-active-bg text-chip-active-text'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                Existing Server .bak
              </button>
              <button
                type="button"
                aria-pressed={restoreSource === 'upload'}
                onClick={() => setRestoreSource('upload')}
                className={cn(
                  'h-9 cursor-pointer rounded-full text-[13px] font-semibold transition-all',
                  restoreSource === 'upload'
                    ? 'bg-chip-active-bg text-chip-active-text'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                Upload .bak Archive
              </button>
            </div>

            {restoreSource === 'existing' ? (
              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold text-text-primary">
                  Select Server Snapshot *
                </span>
                <select
                  aria-label="Select Server Snapshot"
                  value={selectedSnapshotFile}
                  onChange={(e) => setSelectedSnapshotFile(e.target.value)}
                  className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[12.5px] text-text-primary focus:border-primary focus:outline-none"
                >
                  {history
                    .filter((h) => h.type !== 'Restore')
                    .map((item) => (
                      <option key={item.id} value={item.fileName}>
                        {item.fileName} — {item.sizeMb} MB • {item.type}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-border-strong bg-surface-subtle p-5 text-center hover:bg-surface-hover">
                <Upload className="h-5 w-5 text-text-secondary" strokeWidth={1.75} />
                <span className="text-[13px] font-semibold text-text-primary">
                  {uploadedArchiveName || 'Select a .bak archive to upload'}
                </span>
                <input
                  type="file"
                  accept=".bak"
                  className="hidden"
                  onChange={(e) => setUploadedArchiveName(e.target.files?.[0]?.name ?? '')}
                />
              </label>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold text-text-primary">
                Mandatory Restore Reason *
              </span>
              <textarea
                rows={3}
                aria-label="Mandatory Restore Reason"
                value={restoreReason}
                onChange={(e) => setRestoreReason(e.target.value)}
                placeholder="Document operational reason for restoring this database snapshot..."
                className="rounded-[12px] border border-border-subtle bg-surface-subtle p-3 text-[13.5px] text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none"
              />
            </label>

            <div className="flex justify-end">
              <PillButton
                variant="primary"
                size="md"
                leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
                disabled={!restoreTargetFile || !restoreReason.trim()}
                onClick={() => setRestoreModalOpen(true)}
                data-testid="open-restore-confirm-btn"
              >
                Restore Database...
              </PillButton>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Card: Backup & Restore History */}
      <section
        aria-labelledby="history-title"
        className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-resting)]"
      >
        <h2 id="history-title" className="text-[18px] font-semibold text-text-primary">
          Backup &amp; Restore History
        </h2>

        <CharcoalFilterBar
          layoutGroupId="backup-history-filter"
          activeChipId={historyFilter}
          onChipChange={(id) => setHistoryFilter(id as HistoryFilter)}
          searchValue={historySearch}
          onSearchChange={setHistorySearch}
          searchPlaceholder="Search .bak filename, notes, or SHA-256..."
          chips={[
            { id: 'all', label: 'All', count: counts.all },
            { id: 'Automated', label: 'Automated', count: counts.Automated },
            { id: 'Manual', label: 'Manual', count: counts.Manual },
            { id: 'Restore', label: 'Restores', count: counts.Restore },
          ]}
        />

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-wide text-text-secondary">
                <th className="px-4 py-3">File Name</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Created At</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredHistory.map((item) => (
                <tr key={item.id} data-testid={`backup-row-${item.id}`} className="hover:bg-surface-hover/50">
                  <td className="px-4 py-3 font-mono text-[12.5px] font-semibold text-text-primary">
                    {item.fileName}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold',
                        item.type === 'Automated'
                          ? 'bg-kpi-mint-bg text-kpi-mint-text'
                          : item.type === 'Manual'
                            ? 'bg-kpi-sky-bg text-kpi-sky-text'
                            : 'bg-brand-soft text-brand-soft-text',
                      )}
                    >
                      {item.type}
                    </span>
                  </td>
                  <td className="tabular-nums px-4 py-3 text-[13px] text-text-secondary">
                    {item.sizeMb} MB
                  </td>
                  <td className="tabular-nums px-4 py-3 font-mono text-[12px] text-text-secondary">
                    {item.createdAt}
                  </td>
                  <td className="max-w-[260px] truncate px-4 py-3 text-[12.5px] text-text-secondary">
                    {item.notes}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDownloadBak(item)}
                        aria-label={`Download ${item.fileName}`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                      >
                        <Download className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteBackup(item)}
                        aria-label={`Delete ${item.fileName}`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-muted hover:bg-brand-soft hover:text-brand-soft-text"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="flex flex-col gap-3 md:hidden">
          {filteredHistory.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-2 rounded-[14px] border border-border-subtle bg-surface-subtle p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[12px] font-semibold text-text-primary">
                  {item.fileName}
                </span>
                <span className="text-[11px] font-semibold text-text-secondary">{item.type}</span>
              </div>
              <div className="text-[12px] text-text-secondary">{item.notes}</div>
              <div className="flex items-center justify-between text-[11.5px] text-text-muted">
                <span>{item.sizeMb} MB</span>
                <span>{item.createdAt}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Final Restore Confirmation Modal */}
      <RoundedModal
        open={restoreModalOpen}
        onOpenChange={(open) => {
          setRestoreModalOpen(open)
          if (!open) setRestoreConfirmText('')
        }}
        title="Confirm Destructive Database Restore"
        subtitle={`Restoring [ContentDeskDb] from ${restoreTargetFile}`}
        footer={
          <>
            <PillButton variant="secondary" onClick={() => setRestoreModalOpen(false)}>
              Cancel
            </PillButton>
            <PillButton
              variant="primary"
              loading={restoreMutation.isPending}
              disabled={restoreConfirmText.trim() !== 'RESTORE'}
              onClick={() => void handleConfirmRestore()}
              data-testid="confirm-restore-submit-btn"
            >
              Execute Restore
            </PillButton>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="rounded-[14px] border-l-4 border-primary bg-brand-soft p-3.5 text-[13px] text-brand-soft-text">
            Recorded Reason: <strong>{restoreReason}</strong>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-semibold text-text-primary">
              Type <code className="font-mono font-bold text-primary">RESTORE</code> to confirm
            </span>
            <input
              type="text"
              aria-label="Type RESTORE to confirm"
              value={restoreConfirmText}
              onChange={(e) => setRestoreConfirmText(e.target.value)}
              placeholder="RESTORE"
              className="h-11 rounded-[12px] border border-border-subtle bg-surface-subtle px-3 font-mono text-[13.5px] text-text-primary focus:border-primary focus:outline-none"
            />
          </label>
        </div>
      </RoundedModal>
    </motion.div>
  )
}

export function SqlBackupPage() {
  const navigate = useNavigate()

  return (
    <RequirePermission
      permission="Admin.Access"
      fallback={
        <div className="mx-auto max-w-[680px] py-10" data-testid="backup-access-restricted">
          <EmptyStateCard
            icon={<ShieldAlert className="h-6 w-6 text-primary" strokeWidth={1.75} />}
            title="Access Restricted"
            description="SQL Server Database Backup & Restore is restricted to platform Administrators (Admin.Access)."
            ctaLabel="Return to Dashboard"
            onCtaClick={() => navigate('/')}
          />
        </div>
      }
    >
      <SqlBackupContent />
    </RequirePermission>
  )
}
