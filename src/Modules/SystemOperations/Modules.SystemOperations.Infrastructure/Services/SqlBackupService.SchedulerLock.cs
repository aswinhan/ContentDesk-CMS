namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService
{
    private async Task PruneAutomatedBackupsAsync(
        int retentionCount,
        string hostDir,
        CancellationToken cancellationToken)
    {
        var automatedRecords = await dbContext.DatabaseBackupRecords
            .Where(record =>
                (record.BackupType == BackupRecordType.AutoDaily || record.BackupType == BackupRecordType.AutoWeekly) &&
                record.Status == BackupRecordStatus.Completed)
            .OrderByDescending(record => record.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var candidates = automatedRecords
            .Select(record => new PrunableBackupCandidate(record.Id, record.FileName, record.CreatedAtUtc))
            .ToArray();

        var toPrune = BackupScheduleCalculator.SelectCandidatesToPrune(candidates, retentionCount);
        if (toPrune.Count == 0)
        {
            return;
        }

        var pruneIds = toPrune.Select(item => item.Id).ToHashSet();
        var entitiesToRemove = automatedRecords.Where(record => pruneIds.Contains(record.Id)).ToArray();

        foreach (var entity in entitiesToRemove)
        {
            var hostPathResult = BackupPathValidator.ResolveSafeHostPath(hostDir, entity.FileName);
            if (hostPathResult.IsSuccess && File.Exists(hostPathResult.Value))
            {
                File.Delete(hostPathResult.Value);
            }
        }

        dbContext.DatabaseBackupRecords.RemoveRange(entitiesToRemove);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static async Task<int> AcquireSessionAppLockAsync(
        SqlConnection connection,
        CancellationToken cancellationToken)
    {
        const string sql = """
            DECLARE @Result INT;
            EXEC @Result = sp_getapplock
                @Resource = N'ContentDesk_BackupScheduler',
                @LockMode = N'Exclusive',
                @LockOwner = N'Session',
                @LockTimeout = 0;
            SELECT @Result;
            """;

        await using var command = new SqlCommand(sql, connection);
        var result = await command.ExecuteScalarAsync(cancellationToken);
        return result is int intResult ? intResult : -999;
    }

    private static async Task ReleaseSessionAppLockAsync(SqlConnection connection)
    {
        if (connection.State != ConnectionState.Open)
        {
            return;
        }

        try
        {
            const string sql = """
                EXEC sp_releaseapplock
                    @Resource = N'ContentDesk_BackupScheduler',
                    @LockOwner = N'Session';
                """;

            await using var command = new SqlCommand(sql, connection);
            await command.ExecuteNonQueryAsync(CancellationToken.None);
        }
        catch (SqlException)
        {
            // Closing the connection releases the session-scoped lock automatically.
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Scheduled SQL backup skipped because sp_getapplock returned {LockResult}.")]
    private static partial void LogAppLockContention(ILogger logger, int lockResult);
}