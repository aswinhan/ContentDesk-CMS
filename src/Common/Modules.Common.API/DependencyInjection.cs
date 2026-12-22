namespace Modules.Common.API;

public static class DependencyInjection
{
    public static IServiceCollection AddCommonApi(this IServiceCollection services)
    {
        services.AddHttpContextAccessor();
        services.AddDataProtection();
        services.AddScoped<ICurrentUserContext, HttpCurrentUserContext>();
        services.AddProblemDetails();
        services.AddEndpoints(typeof(DependencyInjection).Assembly);

        return services;
    }
}
