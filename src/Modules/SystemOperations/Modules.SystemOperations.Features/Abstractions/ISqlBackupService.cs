namespace Modules.SystemOperations.Features.Abstractions;

public interface ISqlBackupService
{
    Task<Result<SqlBackupDashboardDto>> GetDashboardAsync(
        string? typeFilter,
        CancellationToken cancellationToken = default);

    Task<Result<CreateBackupResponseDto>> CreateManualBackupAsync(
        string? directory,
        string? fileName,
        string? notes,
        bool useCompression,
        CancellationToken cancellationToken = default);

    Task<Result<SaveBackupScheduleResponseDto>> UpdateScheduleAsync(
        UpdateBackupScheduleRequest request,
        CancellationToken cancellationToken = default);

    Task<Result<RunScheduledBackupResponseDto>> RunScheduledBackupNowAsync(
        CancellationToken cancellationToken = default);

    Task<Result<RestoreBackupResponseDto>> RestoreDatabaseAsync(
        Guid? backupId,
        string? sourceFileName,
        string? uploadedFileName,
        Stream? uploadedFileStream,
        long? uploadedFileLength,
        string mandatoryReason,
        CancellationToken cancellationToken = default);

    Task<Result<BackupDownloadResult>> GetDownloadFileAsync(
        Guid backupId,
        CancellationToken cancellationToken = default);

    Task<Result<bool>> DeleteBackupAsync(
        Guid backupId,
        CancellationToken cancellationToken = default);
}