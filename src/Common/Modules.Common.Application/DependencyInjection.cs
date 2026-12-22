namespace Modules.Common.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddCommonApplication(this IServiceCollection services)
    {
        services.AddScoped<ISender, Sender>();
        services.AddTransient(typeof(IPipelineBehavior<,>), typeof(LoggingAndTimingBehavior<,>));
        services.AddTransient(typeof(IPipelineBehavior<,>), typeof(ScopeAuthorizationBehavior<,>));
        services.AddTransient(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));

        return services;
    }

    public static IServiceCollection AddCqrsHandlersFromAssembly(
        this IServiceCollection services,
        Assembly assembly)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(assembly);

        foreach (var type in assembly.DefinedTypes)
        {
            if (type is not { IsAbstract: false, IsInterface: false, IsSealed: true })
            {
                continue;
            }

            foreach (var implementedInterface in type.ImplementedInterfaces)
            {
                if (!implementedInterface.IsGenericType)
                {
                    continue;
                }

                var genericDefinition = implementedInterface.GetGenericTypeDefinition();
                if (genericDefinition == typeof(ICommandHandler<,>) ||
                    genericDefinition == typeof(IQueryHandler<,>))
                {
                    services.TryAddTransient(implementedInterface, type.AsType());
                }
            }
        }

        return services;
    }
}
