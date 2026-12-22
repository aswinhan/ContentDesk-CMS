namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService
{
    public async Task<Result<BackupDownloadResult>> GetDownloadFileAsync(
        Guid backupId,
        CancellationToken cancellationToken = default)
    {
        var record = await dbContext.DatabaseBackupRecords
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == backupId, cancellationToken);

        if (record is null)
        {
            return Result.Failure<BackupDownloadResult>(
                Error.NotFound("SysOps.BackupNotFound", "Backup record was not found."));
        }

        var hostDir = storageOptions.Value.ResolveEffectiveHostDirectory();
        var hostPathResult = BackupPathValidator.ResolveSafeHostPath(hostDir, record.FileName);
        if (hostPathResult.IsFailure)
        {
            return Result.Failure<BackupDownloadResult>(hostPathResult.Error);
        }

        if (!File.Exists(hostPathResult.Value))
        {
            return Result.Failure<BackupDownloadResult>(
                Error.NotFound(
                    "SysOps.BackupFileMissing",
                    $"Backup file '{record.FileName}' is not present on the host backup volume '{hostDir}'. " +
                    $"When SQL Server runs in a separate container, bind-mount SysOps:BackupDirectory to SQL Server's backup path ('{record.FilePath}')."));
        }

        return Result.Success(new BackupDownloadResult(hostPathResult.Value, record.FileName));
    }

    public async Task<Result<bool>> DeleteBackupAsync(
        Guid backupId,
        CancellationToken cancellationToken = default)
    {
        var record = await dbContext.DatabaseBackupRecords
            .FirstOrDefaultAsync(item => item.Id == backupId, cancellationToken);

        if (record is null)
        {
            return Result.Failure<bool>(
                Error.NotFound("SysOps.BackupNotFound", "Backup record was not found."));
        }

        var hostDir = storageOptions.Value.ResolveEffectiveHostDirectory();
        var hostPathResult = BackupPathValidator.ResolveSafeHostPath(hostDir, record.FileName);
        if (hostPathResult.IsSuccess && File.Exists(hostPathResult.Value))
        {
            File.Delete(hostPathResult.Value);
        }

        dbContext.DatabaseBackupRecords.Remove(record);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId,
                currentUserContext.Email ?? "admin@in.abb.com",
                currentUserContext.Email,
                AuditActorType.Human,
                null,
                null,
                null,
                "Platform",
                null,
                "DATABASE_BACKUP_DELETED",
                record.FileName,
                "present",
                "deleted_from_storage",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                null),
            cancellationToken);

        return Result.Success(true);
    }

    private async Task<DatabaseBackupSchedule> GetOrCreateScheduleEntityAsync(CancellationToken cancellationToken)
    {
        var schedule = await dbContext.DatabaseBackupSchedules
            .FirstOrDefaultAsync(item => item.Id == DatabaseBackupSchedule.WellKnownId, cancellationToken);

        if (schedule is not null)
        {
            return schedule;
        }

        schedule = DatabaseBackupSchedule.CreateDefault(
            storageOptions.Value.ResolveEffectiveSqlServerDirectory(),
            timeProvider.GetUtcNow());

        dbContext.DatabaseBackupSchedules.Add(schedule);
        await dbContext.SaveChangesAsync(cancellationToken);
        return schedule;
    }

    private Result<(string SqlBackupDir, string HostBackupDir)> ValidateRequestedDirectory(
        string? requestedDirectory,
        DatabaseBackupSchedule schedule)
    {
        var configuredSqlDir = storageOptions.Value.ResolveEffectiveSqlServerDirectory();
        var configuredHostDir = storageOptions.Value.ResolveEffectiveHostDirectory();

        if (string.IsNullOrWhiteSpace(requestedDirectory))
        {
            return Result.Success((configuredSqlDir, configuredHostDir));
        }

        var trimmed = requestedDirectory.Trim();
        var isAllowed = string.Equals(NormalizeDirComparable(trimmed), NormalizeDirComparable(configuredSqlDir), StringComparison.OrdinalIgnoreCase)
            || string.Equals(NormalizeDirComparable(trimmed), NormalizeDirComparable(configuredHostDir), StringComparison.OrdinalIgnoreCase)
            || string.Equals(NormalizeDirComparable(trimmed), NormalizeDirComparable(schedule.BackupDirectory), StringComparison.OrdinalIgnoreCase);

        if (!isAllowed)
        {
            return Result.Failure<(string, string)>(
                Error.Validation("SysOps.InvalidBackupDirectory", "Target backup directory must match the server-configured backup volume."));
        }

        return Result.Success((configuredSqlDir, configuredHostDir));
    }

    private static string NormalizeDirComparable(string dir) =>
        dir.Trim().TrimEnd('/', '\\');

    private string ResolveDisplayDirectory(DatabaseBackupSchedule schedule) =>
        !string.IsNullOrWhiteSpace(storageOptions.Value.SqlServerBackupDirectory)
            ? storageOptions.Value.SqlServerBackupDirectory!.Trim()
            : !string.IsNullOrWhiteSpace(storageOptions.Value.BackupDirectory)
                ? storageOptions.Value.BackupDirectory!.Trim()
                : schedule.BackupDirectory;
}