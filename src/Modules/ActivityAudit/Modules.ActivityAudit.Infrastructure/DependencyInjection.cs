namespace Modules.ActivityAudit.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddActivityAuditModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddDbContext<ActivityAuditDbContext>((serviceProvider, options) =>
        {
            var resolvedConnectionString = serviceProvider.GetService<IConfiguration>()?.GetConnectionString("ContentDeskDb")
                ?? configuration.GetConnectionString("ContentDeskDb");

            if (!string.IsNullOrWhiteSpace(resolvedConnectionString))
            {
                options.UseSqlServer(
                    resolvedConnectionString,
                    sqlOptions => BaseModuleDbContext.ConfigureSqlServer(
                        sqlOptions,
                        ActivityAuditDbContext.Schema,
                        "__EFMigrationsHistory_ActivityAudit"));
            }

            options.AddInterceptors(serviceProvider.GetRequiredService<AuditableEntityInterceptor>());
        });

        services.TryAddSingleton<AuditAppendLock>();
        services.TryAddScoped<IActivityAuditPublicApi, ActivityAuditPublicApiService>();
        services.TryAddScoped<IActivityAuditQueryService, ActivityAuditQueryService>();

        services.AddCqrsHandlersFromAssembly(AssemblyReference.Assembly);
        services.AddEndpoints(AssemblyReference.Assembly);
        services.AddValidatorsFromAssembly(AssemblyReference.Assembly, includeInternalTypes: true);

        return services;
    }
}