namespace ContentDesk.Host.Initialization;

internal static class M8SystemOperationsSeeder
{
    public static async Task SeedAlwaysAsync(
        SystemOperationsDbContext sysOpsDb,
        BackupStorageOptions storageOptions,
        TimeProvider timeProvider,
        CancellationToken cancellationToken)
    {
        if (!storageOptions.HasExplicitHostBackupDirectory)
        {
            var defaultHostDir = storageOptions.ResolveEffectiveHostDirectory();
            if (!Directory.Exists(defaultHostDir))
            {
                Directory.CreateDirectory(defaultHostDir);
            }
        }

        var exists = await sysOpsDb.DatabaseBackupSchedules
            .AnyAsync(schedule => schedule.Id == DatabaseBackupSchedule.WellKnownId, cancellationToken);

        if (!exists)
        {
            var schedule = DatabaseBackupSchedule.CreateDefault(
                storageOptions.ResolveEffectiveSqlServerDirectory(),
                timeProvider.GetUtcNow());

            sysOpsDb.DatabaseBackupSchedules.Add(schedule);
            await sysOpsDb.SaveChangesAsync(cancellationToken);
        }
    }
}