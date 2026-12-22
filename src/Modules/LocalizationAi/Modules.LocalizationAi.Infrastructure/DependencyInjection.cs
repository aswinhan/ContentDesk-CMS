namespace Modules.LocalizationAi.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddLocalizationAiModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        var connectionString = configuration.GetConnectionString("ContentDeskDb");

        services.AddDbContext<LocalizationAiDbContext>((serviceProvider, options) =>
        {
            var resolvedConnectionString = serviceProvider.GetService<IConfiguration>()?.GetConnectionString("ContentDeskDb") ?? connectionString;
            if (!string.IsNullOrWhiteSpace(resolvedConnectionString))
            {
                options.UseSqlServer(
                    resolvedConnectionString,
                    sqlOptions => BaseModuleDbContext.ConfigureSqlServer(
                        sqlOptions,
                        LocalizationAiDbContext.Schema,
                        "__EFMigrationsHistory_LocalizationAi"));
            }

            options.AddInterceptors(serviceProvider.GetRequiredService<AuditableEntityInterceptor>());
        });

        services.TryAddSingleton<IDeterministicRuleQaService, DeterministicRuleQaService>();
        services.TryAddSingleton<BatchAiJobChannel>();
        services.TryAddScoped<ICentralAiClientFactory, CentralAiClientFactory>();
        services.TryAddScoped<GlossaryCacheService>();
        services.TryAddScoped<FiveStageTranslationPipeline>();
        services.TryAddScoped<IAiProviderAdminService, AiProviderAdminService>();
        services.TryAddScoped<IGlossaryAndTmService, GlossaryAndTmService>();
        services.TryAddScoped<IBatchAiTranslationService, BatchAiTranslationService>();
        services.TryAddScoped<ILqaQueueService, LqaQueueService>();

        services.AddScoped<IPostImportAiQueue, PostImportAiQueue>();
        services.AddScoped<ILqaReleaseReadinessProvider, RealLqaReleaseReadinessProvider>();
        services.AddScoped<ILqaSummaryProvider, LqaSummaryProvider>();
        services.AddHostedService<BatchAiBackgroundWorker>();
        services.AddCqrsHandlersFromAssembly(AssemblyReference.Assembly);
        services.AddHealthChecks()
            .AddCheck<AiProviderConfigurationHealthCheck>("ai_provider_config", tags: ["ready"]);


        services.AddEndpoints(AssemblyReference.Assembly);
        services.AddValidatorsFromAssembly(AssemblyReference.Assembly, includeInternalTypes: true);

        return services;
    }
}
