namespace ContentDesk.Host.Initialization;

internal static class M5DatabaseInitializer
{
    public static async Task MigrateAndSeedM5Async(
        this WebApplication app,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(app);

        var configuration = app.Services.GetRequiredService<IConfiguration>();
        if (string.IsNullOrWhiteSpace(configuration.GetConnectionString("ContentDeskDb")))
        {
            return;
        }

        await using var scope = app.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;

        var identityDb = services.GetRequiredService<IdentityAccessDbContext>();
        var workspaceDb = services.GetRequiredService<WorkspaceDbContext>();
        var catalogDb = services.GetRequiredService<ContentCatalogDbContext>();
        var aiDb = services.GetRequiredService<LocalizationAiDbContext>();
        var deliveryDb = services.GetRequiredService<DeliveryDbContext>();
        var auditDb = services.GetRequiredService<ActivityAuditDbContext>();
        var sysOpsDb = services.GetRequiredService<SystemOperationsDbContext>();

        await identityDb.Database.MigrateAsync(cancellationToken);
        await workspaceDb.Database.MigrateAsync(cancellationToken);
        await catalogDb.Database.MigrateAsync(cancellationToken);
        await aiDb.Database.MigrateAsync(cancellationToken);
        await deliveryDb.Database.MigrateAsync(cancellationToken);
        await auditDb.Database.MigrateAsync(cancellationToken);
        await sysOpsDb.Database.MigrateAsync(cancellationToken);

        await ConfigureSqlServer2025OptionsAsync(identityDb, cancellationToken);

        var timeProvider = services.GetRequiredService<TimeProvider>();
        var environment = services.GetRequiredService<IHostEnvironment>();
        var passwordHasher = services.GetRequiredService<IPasswordHasher<UserAccount>>();
        var auditApi = services.GetRequiredService<IActivityAuditPublicApi>();
        var ruleQaService = services.GetRequiredService<IDeterministicRuleQaService>();
        var backupStorageOptions = services.GetRequiredService<IOptions<BackupStorageOptions>>().Value;

        await M5IdentitySeeder.SeedAlwaysAsync(identityDb, timeProvider, cancellationToken);
        await M5WorkspaceSeeder.SeedAlwaysAsync(workspaceDb, cancellationToken);
        await M7LocalizationAiAndDeliverySeeder.SeedAlwaysAsync(aiDb, deliveryDb, timeProvider, cancellationToken);
        await M8SystemOperationsSeeder.SeedAlwaysAsync(sysOpsDb, backupStorageOptions, timeProvider, cancellationToken);

        if (environment.IsDevelopment())
        {
            var devPassword = configuration["DevSeed:DefaultPassword"] ?? "ABB@ContentDesk2026";
            await M5IdentitySeeder.SeedDevelopmentUsersAsync(identityDb, passwordHasher, timeProvider, devPassword, cancellationToken);
            await M5WorkspaceSeeder.SeedDevelopmentWorkspaceAsync(workspaceDb, cancellationToken);
            await M6CatalogSeeder.SeedDevelopmentCatalogAsync(catalogDb, ruleQaService, timeProvider, cancellationToken);
            await M7LocalizationAiAndDeliverySeeder.SeedDevelopmentAsync(aiDb, deliveryDb, timeProvider, cancellationToken);
            await M5WorkspaceSeeder.SeedDevelopmentAuditAsync(auditDb, auditApi, cancellationToken);
        }
    }

    private static async Task ConfigureSqlServer2025OptionsAsync(
        IdentityAccessDbContext dbContext,
        CancellationToken cancellationToken)
    {
        if (!dbContext.Database.IsSqlServer())
        {
            return;
        }

        const string sql = """
            IF DB_ID() IS NOT NULL AND DB_NAME() NOT IN (N'master', N'tempdb', N'model', N'msdb')
            BEGIN
                IF (SELECT is_read_committed_snapshot_on FROM sys.databases WHERE database_id = DB_ID()) = 0
                    EXEC(N'ALTER DATABASE CURRENT SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;');
                IF (SELECT is_accelerated_database_recovery_on FROM sys.databases WHERE database_id = DB_ID()) = 0
                    EXEC(N'ALTER DATABASE CURRENT SET ACCELERATED_DATABASE_RECOVERY = ON;');
                BEGIN TRY
                    IF (SELECT is_optimized_locking_on FROM sys.databases WHERE database_id = DB_ID()) = 0
                        EXEC(N'ALTER DATABASE CURRENT SET OPTIMIZED_LOCKING = ON;');
                END TRY
                BEGIN CATCH
                END CATCH
            END
            """;

        await dbContext.Database.ExecuteSqlRawAsync(sql, cancellationToken);
    }
}