namespace Modules.Common.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddCommonInfrastructure(this IServiceCollection services)
    {
        services.AddCommonTime();
        services.AddCommonHybridCache();
        services.AddScoped<AuditableEntityInterceptor>();
        services.TryAddSingleton<IAsyncJobTracker, InMemoryAsyncJobTracker>();

        return services;
    }
}
