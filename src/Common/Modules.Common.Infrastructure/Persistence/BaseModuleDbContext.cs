namespace Modules.Common.Infrastructure.Persistence;

public abstract class BaseModuleDbContext(DbContextOptions options) : DbContext(options)
{
    public const int SqlServer2025CompatibilityLevel = 170;

    protected abstract string SchemaName { get; }
    protected virtual string MigrationsHistoryTableName => $"__EFMigrationsHistory_{GetType().Name.Replace("DbContext", string.Empty, StringComparison.Ordinal)}";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);

        modelBuilder.HasDefaultSchema(SchemaName);
        ApplySoftDeletionQueryFilters(modelBuilder);
        base.OnModelCreating(modelBuilder);
    }

    public static void ConfigureSqlServer(
        SqlServerDbContextOptionsBuilder sqlOptions,
        string schemaName,
        string migrationsHistoryTable)
    {
        ArgumentNullException.ThrowIfNull(sqlOptions);

        sqlOptions.MigrationsHistoryTable(migrationsHistoryTable, schemaName);
        sqlOptions.UseCompatibilityLevel(SqlServer2025CompatibilityLevel);
    }

    private static void ApplySoftDeletionQueryFilters(ModelBuilder modelBuilder)
    {
        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            if (typeof(AuditableEntity).IsAssignableFrom(entityType.ClrType))
            {
                var method = typeof(BaseModuleDbContext)
                    .GetMethod(nameof(ConfigureSoftDeletionFilter), System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static)!
                    .MakeGenericMethod(entityType.ClrType);

                method.Invoke(null, [modelBuilder]);
            }
        }
    }

    private static void ConfigureSoftDeletionFilter<TEntity>(ModelBuilder modelBuilder)
        where TEntity : AuditableEntity
    {
        modelBuilder.Entity<TEntity>()
            .HasQueryFilter(QueryFilterName.SoftDeletion.ToString(), entity => !entity.IsDeleted);
    }
}
