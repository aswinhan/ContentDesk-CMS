namespace Modules.SystemOperations.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddSystemOperationsModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.Configure<BackupStorageOptions>(configuration.GetSection(BackupStorageOptions.SectionName));


        var connectionString = configuration.GetConnectionString("ContentDeskDb");

        services.AddDbContext<SystemOperationsDbContext>((serviceProvider, options) =>
        {
            var resolvedConnectionString = serviceProvider.GetService<IConfiguration>()?.GetConnectionString("ContentDeskDb") ?? connectionString;
            if (!string.IsNullOrWhiteSpace(resolvedConnectionString))
            {
                options.UseSqlServer(
                    resolvedConnectionString,
                    sqlOptions => BaseModuleDbContext.ConfigureSqlServer(
                        sqlOptions,
                        SystemOperationsDbContext.Schema,
                        "__EFMigrationsHistory_SystemOperations"));
            }

            options.AddInterceptors(serviceProvider.GetRequiredService<AuditableEntityInterceptor>());
        });

        services.AddDataProtection()
            .SetApplicationName("ContentDeskCms")
            .PersistKeysToDbContext<SystemOperationsDbContext>();

        services.Replace(ServiceDescriptor.Singleton<IAsyncJobTracker, SqlAsyncJobTracker>());

        services.AddScoped<SqlBackupService>();
        services.AddScoped<ISqlBackupService>(sp => sp.GetRequiredService<SqlBackupService>());
        services.AddHostedService<AutomatedBackupSchedulerWorker>();

        services.AddHealthChecks()
            .AddCheck<SqlServerConnectivityHealthCheck>("sqlserver_connectivity", tags: ["ready"])
            .AddCheck<BackupDirectoryHealthCheck>("backup_directory", tags: ["ready"]);

        services.AddCqrsHandlersFromAssembly(AssemblyReference.Assembly);

        services.AddEndpoints(AssemblyReference.Assembly);
        services.AddValidatorsFromAssembly(AssemblyReference.Assembly, includeInternalTypes: true);

        return services;
    }
}
