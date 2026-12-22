namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService
{
    public async Task<Result<RestoreBackupResponseDto>> RestoreDatabaseAsync(
        Guid? backupId,
        string? sourceFileName,
        string? uploadedFileName,
        Stream? uploadedFileStream,
        long? uploadedFileLength,
        string mandatoryReason,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(mandatoryReason))
        {
            return Result.Failure<RestoreBackupResponseDto>(
                Error.Validation("SysOps.MandatoryReasonRequired", "Mandatory Restore Reason is required."));
        }

        var trimmedReason = mandatoryReason.Trim();
        var hostDir = storageOptions.Value.ResolveEffectiveHostDirectory();
        var sqlDir = storageOptions.Value.ResolveEffectiveSqlServerDirectory();

        var sourceResult = await ResolveRestoreSourceAsync(
            backupId, sourceFileName, uploadedFileName, uploadedFileStream, uploadedFileLength, hostDir, cancellationToken);
        if (sourceResult.IsFailure)
        {
            return Result.Failure<RestoreBackupResponseDto>(sourceResult.Error);
        }

        var (resolvedFileName, snapshotSizeBytes) = sourceResult.Value;
        var sqlPathResult = BackupPathValidator.ResolveSafeSqlServerPath(sqlDir, resolvedFileName);
        if (sqlPathResult.IsFailure)
        {
            return Result.Failure<RestoreBackupResponseDto>(sqlPathResult.Error);
        }

        var connectionString = dbContext.Database.GetConnectionString();
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return Result.Failure<RestoreBackupResponseDto>(
                Error.Failure("SysOps.MissingConnectionString", "SQL Server connection string is not configured."));
        }

        var csb = new SqlConnectionStringBuilder(connectionString);
        var dbValidation = BackupPathValidator.ValidateDatabaseIdentifier(csb.InitialCatalog);
        if (dbValidation.IsFailure)
        {
            return Result.Failure<RestoreBackupResponseDto>(dbValidation.Error);
        }

        await ExecuteSqlRestoreAsync(
            connectionString,
            dbValidation.Value,
            sqlPathResult.Value,
            cancellationToken);

        var utcNow = timeProvider.GetUtcNow();
        var schedule = await GetOrCreateScheduleEntityAsync(cancellationToken);
        var restoreRecord = DatabaseBackupRecord.Create(
            Guid.NewGuid(),
            BackupRecordType.Restore,
            resolvedFileName,
            sqlPathResult.Value,
            snapshotSizeBytes,
            "ZSTD",
            currentUserContext.UserId,
            $"Restored [{dbValidation.Value}] WITH REPLACE — {trimmedReason}",
            BackupRecordStatus.Completed,
            utcNow);

        dbContext.DatabaseBackupRecords.Add(restoreRecord);
        await dbContext.SaveChangesAsync(cancellationToken);

        var auditResult = await auditApi.AppendAsync(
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
                "DATABASE_RESTORED",
                $"[{dbValidation.Value}] <- {resolvedFileName}",
                "live_db_state",
                $"Restored from {resolvedFileName}",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                trimmedReason),
            cancellationToken);

        return Result.Success(new RestoreBackupResponseDto(
            MapRecordDto(restoreRecord, schedule.TimeZoneId),
            auditResult.CurrentHash));
    }
}