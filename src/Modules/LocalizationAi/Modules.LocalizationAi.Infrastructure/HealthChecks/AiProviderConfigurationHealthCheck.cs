namespace Modules.LocalizationAi.Infrastructure.HealthChecks;

internal sealed class AiProviderConfigurationHealthCheck(IServiceScopeFactory serviceScopeFactory) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await using var scope = serviceScopeFactory.CreateAsyncScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<LocalizationAiDbContext>();
            if (!dbContext.Database.IsRelational())
            {
                return HealthCheckResult.Healthy("Non-relational AI provider check.");
            }

            var configured = await dbContext.AiProviderConfigurations
                .AsNoTracking()
                .AnyAsync(cancellationToken);

            return configured
                ? HealthCheckResult.Healthy("Admin AI provider configuration row is present.")
                : HealthCheckResult.Degraded("Admin AI provider configuration row is missing.");
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex) when (ex is not OutOfMemoryException)
        {
            return HealthCheckResult.Degraded("Unable to inspect AI provider configuration.", ex);
        }
    }
}