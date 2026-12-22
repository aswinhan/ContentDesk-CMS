namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class AutomatedBackupSchedulerWorker(
    IServiceScopeFactory serviceScopeFactory,
    IOptions<BackupStorageOptions> storageOptions,
    TimeProvider timeProvider,
    ILogger<AutomatedBackupSchedulerWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var pollSeconds = Math.Clamp(storageOptions.Value.SchedulerPollSeconds, 5, 3600);
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(pollSeconds));

        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await CheckAndExecuteIfDueAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex) when (ex is not OutOfMemoryException)
            {
                LogSchedulerTickFailed(logger, ex);
            }
        }
    }

    private async Task CheckAndExecuteIfDueAsync(CancellationToken cancellationToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();
        if (!dbContext.Database.IsRelational())
        {
            return;
        }

        var schedule = await dbContext.DatabaseBackupSchedules
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == DatabaseBackupSchedule.WellKnownId, cancellationToken);

        if (schedule is null || !schedule.IsEnabled || !schedule.NextRunAtUtc.HasValue)
        {
            return;
        }

        var utcNow = timeProvider.GetUtcNow();
        if (schedule.NextRunAtUtc.Value > utcNow)
        {
            return;
        }

        var backupService = scope.ServiceProvider.GetRequiredService<SqlBackupService>();
        var result = await backupService.TryExecuteScheduledBackupCoreAsync(
            isSystemTrigger: true,
            cancellationToken);

        if (result.IsFailure)
        {
            LogScheduledBackupFailed(logger, result.Error.Description);
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Automated SQL backup scheduler tick failed.")]
    private static partial void LogSchedulerTickFailed(ILogger logger, Exception exception);

    [LoggerMessage(Level = LogLevel.Error, Message = "Automated SQL backup execution failed: {ErrorMessage}")]
    private static partial void LogScheduledBackupFailed(ILogger logger, string errorMessage);
}