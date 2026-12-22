namespace Modules.Delivery.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddDeliveryModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        var connectionString = configuration.GetConnectionString("ContentDeskDb");

        services.AddDbContext<DeliveryDbContext>((serviceProvider, options) =>
        {
            var resolvedConnectionString = serviceProvider.GetService<IConfiguration>()?.GetConnectionString("ContentDeskDb") ?? connectionString;
            if (!string.IsNullOrWhiteSpace(resolvedConnectionString))
            {
                options.UseSqlServer(
                    resolvedConnectionString,
                    sqlOptions => BaseModuleDbContext.ConfigureSqlServer(
                        sqlOptions,
                        DeliveryDbContext.Schema,
                        "__EFMigrationsHistory_Delivery"));
            }

            options.AddInterceptors(serviceProvider.GetRequiredService<AuditableEntityInterceptor>());
        });

        services.TryAddSingleton<IDnsResolver, SystemDnsResolver>();
        services.TryAddSingleton<WebhookDispatchChannel>();
        services.TryAddSingleton<TokenHitCounterService>();
        services.AddHostedService(sp => sp.GetRequiredService<TokenHitCounterService>());
        services.AddHostedService<WebhookDispatcherWorker>();

        services.TryAddScoped<IWebhookSsrfGuard, WebhookSsrfGuard>();
        services.TryAddScoped<ApiTokenAuthService>();
        services.TryAddScoped<WebhookDeliverySender>();
        services.TryAddScoped<IApiWebhooksService, ApiWebhooksService>();
        services.TryAddScoped<IDeliveryEndpointService, DeliveryEndpointService>();
        services.AddScoped<IDeliveryWebhookPublisher, DeliveryWebhookPublisher>();

        services.AddHttpClient(WebhookDispatcherWorker.HttpClientName)
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false })
            .AddStandardResilienceHandler();

        services.AddCqrsHandlersFromAssembly(AssemblyReference.Assembly);

        services.AddEndpoints(AssemblyReference.Assembly);
        services.AddValidatorsFromAssembly(AssemblyReference.Assembly, includeInternalTypes: true);

        return services;
    }
}
