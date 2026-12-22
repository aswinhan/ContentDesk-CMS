namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService(
    SystemOperationsDbContext dbContext,
    ICurrentUserContext currentUserContext,
    IActivityAuditPublicApi auditApi,
    IOptions<BackupStorageOptions> storageOptions,
    TimeProvider timeProvider,
    ILogger<SqlBackupService> logger) : ISqlBackupService
{
    public async Task<Result<SqlBackupDashboardDto>> GetDashboardAsync(
        string? typeFilter,
        CancellationToken cancellationToken = default)
    {
        var schedule = await GetOrCreateScheduleEntityAsync(cancellationToken);
        var allRecords = await dbContext.DatabaseBackupRecords
            .AsNoTracking()
            .OrderByDescending(record => record.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var filteredRecords = FilterRecords(allRecords, typeFilter);
        var scheduleDto = MapScheduleDto(schedule);
        var historyDtos = filteredRecords.Select(record => MapRecordDto(record, schedule.TimeZoneId)).ToArray();
        var kpis = BuildKpis(allRecords, schedule);

        return Result.Success(new SqlBackupDashboardDto(
            ResolveDisplayDirectory(schedule),
            scheduleDto,
            historyDtos,
            kpis));
    }

    public async Task<Result<SaveBackupScheduleResponseDto>> UpdateScheduleAsync(
        UpdateBackupScheduleRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (!Enum.TryParse<BackupFrequency>(request.Frequency, ignoreCase: true, out var frequency))
        {
            return Result.Failure<SaveBackupScheduleResponseDto>(
                Error.Validation("SysOps.InvalidFrequency", "Frequency must be Daily or Weekly."));
        }

        if (!BackupScheduleCalculator.TryParseRunTime(request.RunTimeIst, out var runTime))
        {
            return Result.Failure<SaveBackupScheduleResponseDto>(
                Error.Validation("SysOps.InvalidRunTime", "RunTimeIst must be a valid time."));
        }

        DayOfWeek? dayOfWeek = null;
        if (frequency == BackupFrequency.Weekly)
        {
            dayOfWeek = BackupScheduleCalculator.TryParseDayOfWeek(request.DayOfWeek, out var parsedDay)
                ? parsedDay
                : DayOfWeek.Sunday;
        }

        var schedule = await GetOrCreateScheduleEntityAsync(cancellationToken);
        var effectiveDir = schedule.BackupDirectory;
        if (!string.IsNullOrWhiteSpace(request.BackupDirectory))
        {
            var dirCheck = ValidateRequestedDirectory(request.BackupDirectory, schedule);
            if (dirCheck.IsFailure)
            {
                return Result.Failure<SaveBackupScheduleResponseDto>(dirCheck.Error);
            }

            effectiveDir = dirCheck.Value.SqlBackupDir;
        }

        var prevSummary = $"{schedule.Frequency} @ {BackupScheduleCalculator.FormatRunTimeIst(schedule.RunTimeLocal)} (keep {schedule.RetentionCount})";
        schedule.UpdateSchedule(
            request.Enabled,
            frequency,
            runTime,
            string.IsNullOrWhiteSpace(request.TimeZoneId) ? schedule.TimeZoneId : request.TimeZoneId,
            dayOfWeek,
            request.RetentionCount,
            request.AutoCompression,
            effectiveDir,
            timeProvider.GetUtcNow());

        await dbContext.SaveChangesAsync(cancellationToken);

        var newSummary = $"{schedule.Frequency} @ {BackupScheduleCalculator.FormatRunTimeIst(schedule.RunTimeLocal)} (keep {schedule.RetentionCount})";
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
                "DATABASE_BACKUP_SCHEDULE_UPDATED",
                "sql.backup.scheduler",
                prevSummary,
                newSummary,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                null),
            cancellationToken);

        return Result.Success(new SaveBackupScheduleResponseDto(MapScheduleDto(schedule), auditResult.CurrentHash));
    }
}