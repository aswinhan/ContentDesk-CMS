namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService
{
    public async Task<Result<RunScheduledBackupResponseDto>> RunScheduledBackupNowAsync(
        CancellationToken cancellationToken = default)
    {
        var outcome = await TryExecuteScheduledBackupCoreAsync(
            isSystemTrigger: false,
            cancellationToken);

        if (outcome.IsFailure)
        {
            return Result.Failure<RunScheduledBackupResponseDto>(outcome.Error);
        }

        if (outcome.Value is null)
        {
            return Result.Failure<RunScheduledBackupResponseDto>(
                Error.Conflict("SysOps.BackupLockHeld", "Another scheduled backup is already executing on a different instance."));
        }

        return Result.Success(new RunScheduledBackupResponseDto(outcome.Value));
    }

    public async Task<Result<BackupRecordDto?>> TryExecuteScheduledBackupCoreAsync(
        bool isSystemTrigger,
        CancellationToken cancellationToken = default)
    {
        var connectionString = dbContext.Database.GetConnectionString();
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return Result.Failure<BackupRecordDto?>(
                Error.Failure("SysOps.MissingConnectionString", "SQL Server connection string is not configured."));
        }

        await using var lockConnection = new SqlConnection(connectionString);
        await lockConnection.OpenAsync(cancellationToken);

        var lockResult = await AcquireSessionAppLockAsync(lockConnection, cancellationToken);
        if (lockResult < 0)
        {
            LogAppLockContention(logger, lockResult);
            return Result.Success<BackupRecordDto?>(null);
        }

        try
        {
            var schedule = await GetOrCreateScheduleEntityAsync(cancellationToken);
            var csb = new SqlConnectionStringBuilder(connectionString);
            var dbValidation = BackupPathValidator.ValidateDatabaseIdentifier(csb.InitialCatalog);
            if (dbValidation.IsFailure)
            {
                return Result.Failure<BackupRecordDto?>(dbValidation.Error);
            }

            var utcNow = timeProvider.GetUtcNow();
            var suffix = schedule.Frequency == BackupFrequency.Weekly ? "auto_weekly" : "auto_daily";
            var fileName = BackupPathValidator.GenerateAutoFileName(
                dbValidation.Value, utcNow, schedule.TimeZoneId, suffix);

            var sqlDir = storageOptions.Value.ResolveEffectiveSqlServerDirectory();
            var hostDir = storageOptions.Value.ResolveEffectiveHostDirectory();

            var sqlPathResult = BackupPathValidator.ResolveSafeSqlServerPath(sqlDir, fileName);
            if (sqlPathResult.IsFailure)
            {
                return Result.Failure<BackupRecordDto?>(sqlPathResult.Error);
            }

            var hostPathResult = BackupPathValidator.ResolveSafeHostPath(hostDir, fileName);
            if (hostPathResult.IsFailure)
            {
                return Result.Failure<BackupRecordDto?>(hostPathResult.Error);
            }

            var sizeBytes = await ExecuteSqlBackupAsync(
                connectionString,
                dbValidation.Value,
                sqlPathResult.Value,
                hostPathResult.Value,
                schedule.UseCompression,
                cancellationToken);

            var recordType = schedule.Frequency == BackupFrequency.Weekly
                ? BackupRecordType.AutoWeekly
                : BackupRecordType.AutoDaily;

            var notes = isSystemTrigger
                ? $"Scheduled {schedule.Frequency} Automated Snapshot"
                : $"Immediate {schedule.Frequency} scheduled job execution";

            var record = DatabaseBackupRecord.Create(
                Guid.NewGuid(),
                recordType,
                fileName,
                sqlPathResult.Value,
                sizeBytes,
                schedule.UseCompression ? "ZSTD" : "None",
                isSystemTrigger ? null : currentUserContext.UserId,
                notes,
                BackupRecordStatus.Completed,
                utcNow);

            dbContext.DatabaseBackupRecords.Add(record);
            schedule.RecordExecution(utcNow);
            await dbContext.SaveChangesAsync(cancellationToken);

            await PruneAutomatedBackupsAsync(schedule.RetentionCount, hostDir, cancellationToken);

            await auditApi.AppendAsync(
                new AuditEntryRequest(
                    isSystemTrigger ? null : currentUserContext.UserId,
                    isSystemTrigger ? "system-scheduler@in.abb.com" : (currentUserContext.Email ?? "admin@in.abb.com"),
                    isSystemTrigger ? "SQL Backup Scheduler" : currentUserContext.Email,
                    AuditActorType.System,
                    null,
                    null,
                    null,
                    "Platform",
                    null,
                    "DATABASE_BACKUP_SCHEDULED",
                    sqlPathResult.Value,
                    null,
                    $"{record.FileName} ({record.SizeBytes} bytes, {record.CompressionAlgorithm})",
                    currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                    notes),
                cancellationToken);

            return Result.Success<BackupRecordDto?>(MapRecordDto(record, schedule.TimeZoneId));
        }
        finally
        {
            await ReleaseSessionAppLockAsync(lockConnection);
        }
    }
}