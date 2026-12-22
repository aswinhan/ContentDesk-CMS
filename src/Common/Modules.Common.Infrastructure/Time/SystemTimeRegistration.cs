namespace Modules.Common.Infrastructure.Time;

public static class SystemTimeRegistration
{
    public static IServiceCollection AddCommonTime(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);
        return services;
    }
}
