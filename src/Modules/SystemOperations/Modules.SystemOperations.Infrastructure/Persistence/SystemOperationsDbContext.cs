namespace Modules.SystemOperations.Infrastructure.Persistence;

public sealed class SystemOperationsDbContext(DbContextOptions<SystemOperationsDbContext> options)
    : BaseModuleDbContext(options), IDataProtectionKeyContext
{
    public const string Schema = "sysops";


    public DbSet<BackgroundJob> BackgroundJobs => Set<BackgroundJob>();
    public DbSet<DatabaseBackupSchedule> DatabaseBackupSchedules => Set<DatabaseBackupSchedule>();
    public DbSet<DatabaseBackupRecord> DatabaseBackupRecords => Set<DatabaseBackupRecord>();
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);

        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(SystemOperationsDbContext).Assembly);
    }

    protected override string SchemaName => Schema;
}
