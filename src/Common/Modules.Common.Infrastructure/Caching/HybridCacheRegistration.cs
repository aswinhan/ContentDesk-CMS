namespace Modules.Common.Infrastructure.Caching;

public static class HybridCacheRegistration
{
    public const int DefaultMaxPayloadBytes = 16 * 1024 * 1024;

    public static IServiceCollection AddCommonHybridCache(this IServiceCollection services)
    {
        services.AddHybridCache(options =>
        {
            options.MaximumPayloadBytes = DefaultMaxPayloadBytes;
            options.DefaultEntryOptions = new HybridCacheEntryOptions
            {
                LocalCacheExpiration = TimeSpan.FromMinutes(1),
                Expiration = TimeSpan.FromMinutes(15)
            };
        });

        return services;
    }
}
