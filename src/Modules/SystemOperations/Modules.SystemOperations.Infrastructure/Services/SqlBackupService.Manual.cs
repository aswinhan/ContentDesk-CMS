namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService
{
    public async Task<Result<CreateBackupResponseDto>> CreateManualBackupAsync(
        string? directory,
        string? fileName,
        string? notes,
        bool useCompression,
        CancellationToken cancellationToken = default)
    {
        var schedule = await GetOrCreateScheduleEntityAsync(cancellationToken);
        var dirCheck = ValidateRequestedDirectory(directory, schedule);
        if (dirCheck.IsFailure)
        {
            return Result.Failure<CreateBackupResponseDto>(dirCheck.Error);
        }

        var (sqlBackupDir, hostBackupDir) = dirCheck.Value;
        var connectionString = dbContext.Database.GetConnectionString();
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return Result.Failure<CreateBackupResponseDto>(
                Error.Failure("SysOps.MissingConnectionString", "SQL Server connection string is not configured."));
        }

        var csb = new SqlConnectionStringBuilder(connectionString);
        var dbValidation = BackupPathValidator.ValidateDatabaseIdentifier(csb.InitialCatalog);
        if (dbValidation.IsFailure)
        {
            return Result.Failure<CreateBackupResponseDto>(dbValidation.Error);
        }

        var utcNow = timeProvider.GetUtcNow();
        var resolvedFileName = string.IsNullOrWhiteSpace(fileName)
            ? BackupPathValidator.GenerateAutoFileName(dbValidation.Value, utcNow, schedule.TimeZoneId)
            : fileName.Trim();

        var sqlPathResult = BackupPathValidator.ResolveSafeSqlServerPath(sqlBackupDir, resolvedFileName);
        if (sqlPathResult.IsFailure)
        {
            return Result.Failure<CreateBackupResponseDto>(sqlPathResult.Error);
        }

        var hostPathResult = BackupPathValidator.ResolveSafeHostPath(hostBackupDir, resolvedFileName);
        if (hostPathResult.IsFailure)
        {
            return Result.Failure<CreateBackupResponseDto>(hostPathResult.Error);
        }

        var sizeBytes = await ExecuteSqlBackupAsync(
            connectionString,
            dbValidation.Value,
            sqlPathResult.Value,
            hostPathResult.Value,
            useCompression,
            cancellationToken);

        var effectiveNotes = string.IsNullOrWhiteSpace(notes)
            ? "Manual on-demand SQL Server snapshot"
            : notes.Trim();

        var record = DatabaseBackupRecord.Create(
            Guid.NewGuid(),
            BackupRecordType.Manual,
            resolvedFileName,
            sqlPathResult.Value,
            sizeBytes,
            useCompression ? "ZSTD" : "None",
            currentUserContext.UserId,
            effectiveNotes,
            BackupRecordStatus.Completed,
            utcNow);

        dbContext.DatabaseBackupRecords.Add(record);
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
                "DATABASE_BACKUP_CREATED",
                sqlPathResult.Value,
                null,
                $"{record.FileName} ({record.SizeBytes} bytes, {record.CompressionAlgorithm})",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                effectiveNotes),
            cancellationToken);

        var dto = MapRecordDto(record, schedule.TimeZoneId);
        return Result.Success(new CreateBackupResponseDto(dto, auditResult.CurrentHash));
    }
}