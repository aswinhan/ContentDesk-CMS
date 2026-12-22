namespace Modules.SystemOperations.Features.Abstractions;

public sealed record BackupScheduleDto(
    bool Enabled,
    string Frequency,
    string RunTimeIst,
    string DayOfWeek,
    int RetentionCount,
    bool AutoCompression,
    string TimeZoneId,
    string CompressionAlgorithm,
    DateTimeOffset? LastRunAtUtc,
    DateTimeOffset? NextRunAtUtc);

public sealed record BackupRecordDto(
    Guid Id,
    string FileName,
    string Type,
    double SizeMb,
    string CreatedAt,
    string Compression,
    string Notes,
    string Status,
    string Sha256);

public sealed record BackupKpisDto(
    string LastSuccessLabel,
    double LatestSizeMb,
    string ScheduleSummary,
    int TotalCount);

public sealed record SqlBackupDashboardDto(
    string Directory,
    BackupScheduleDto Schedule,
    IReadOnlyList<BackupRecordDto> History,
    BackupKpisDto Kpis);

public sealed record CreateManualBackupRequest(
    string? Directory = null,
    string? FileName = null,
    string? Notes = null,
    string? NotesOrReason = null,
    bool? Compression = null,
    bool? UseCompression = null);

public sealed record UpdateBackupScheduleRequest(
    bool Enabled,
    string Frequency,
    string RunTimeIst,
    string? DayOfWeek = null,
    int RetentionCount = 7,
    bool AutoCompression = true,
    string? BackupDirectory = null,
    string? TimeZoneId = null);

public sealed record RestoreDatabaseRequest(
    Guid? BackupId = null,
    string? SourceFileName = null,
    string? FileName = null,
    string? Reason = null,
    string? MandatoryReason = null,
    string? ConfirmText = null);

public sealed record CreateBackupResponseDto(
    BackupRecordDto Backup,
    string AuditHash);

public sealed record SaveBackupScheduleResponseDto(
    BackupScheduleDto Schedule,
    string AuditHash);

public sealed record RunScheduledBackupResponseDto(
    BackupRecordDto Backup);

public sealed record RestoreBackupResponseDto(
    BackupRecordDto Restore,
    string AuditHash);

public sealed record BackupDownloadResult(
    string FilePath,
    string FileName);