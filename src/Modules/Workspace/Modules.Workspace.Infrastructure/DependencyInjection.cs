namespace Modules.Workspace.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddWorkspaceModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddDbContext<WorkspaceDbContext>((serviceProvider, options) =>
        {
            var resolvedConnectionString = serviceProvider.GetService<IConfiguration>()?.GetConnectionString("ContentDeskDb")
                ?? configuration.GetConnectionString("ContentDeskDb");

            if (!string.IsNullOrWhiteSpace(resolvedConnectionString))
            {
                options.UseSqlServer(
                    resolvedConnectionString,
                    sqlOptions => BaseModuleDbContext.ConfigureSqlServer(
                        sqlOptions,
                        WorkspaceDbContext.Schema,
                        "__EFMigrationsHistory_Workspace"));
            }

            options.AddInterceptors(serviceProvider.GetRequiredService<AuditableEntityInterceptor>());
        });

        services.TryAddScoped<IWorkspacePublicApi, WorkspacePublicApiService>();
        services.TryAddScoped<IWorkspaceService, WorkspaceService>();

        services.AddCqrsHandlersFromAssembly(AssemblyReference.Assembly);
        services.AddEndpoints(AssemblyReference.Assembly);
        services.AddValidatorsFromAssembly(AssemblyReference.Assembly, includeInternalTypes: true);

        return services;
    }
}