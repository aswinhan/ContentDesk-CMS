namespace Modules.ContentCatalog.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddContentCatalogModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddDbContext<ContentCatalogDbContext>((serviceProvider, options) =>
        {
            var resolvedConnectionString = serviceProvider.GetService<IConfiguration>()?.GetConnectionString("ContentDeskDb")
                ?? configuration.GetConnectionString("ContentDeskDb");

            if (!string.IsNullOrWhiteSpace(resolvedConnectionString))
            {
                options.UseSqlServer(
                    resolvedConnectionString,
                    sqlOptions => BaseModuleDbContext.ConfigureSqlServer(
                        sqlOptions,
                        ContentCatalogDbContext.Schema,
                        "__EFMigrationsHistory_ContentCatalog"));
            }

            options.AddInterceptors(serviceProvider.GetRequiredService<AuditableEntityInterceptor>());
        });

        services.TryAddScoped<CatalogGuardHelper>();

        services.TryAddScoped<IEnvironmentReleaseReadinessProvider, RealEnvironmentReleaseReadinessProvider>();
        services.TryAddScoped<IContentCatalogCloner, SqlBulkCopyContentCatalogCloner>();
        services.TryAddScoped<IContentCatalogReadApi, ContentCatalogReadApiService>();
        services.TryAddScoped<IContentCatalogAiApi, ContentCatalogAiApiService>();
        services.TryAddScoped<IStaticTextCatalogService, StaticTextCatalogService>();
        services.TryAddScoped<ISvgCatalogService, SvgCatalogService>();
        services.TryAddScoped<IExcelRoundtripService, ExcelRoundtripService>();

        services.AddCqrsHandlersFromAssembly(AssemblyReference.Assembly);
        services.AddEndpoints(AssemblyReference.Assembly);
        services.AddValidatorsFromAssembly(AssemblyReference.Assembly, includeInternalTypes: true);

        return services;
    }
}
