namespace Modules.SystemOperations.Infrastructure.HealthChecks;

internal sealed class SqlServerConnectivityHealthCheck(IServiceScopeFactory serviceScopeFactory) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await using var scope = serviceScopeFactory.CreateAsyncScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();

            if (!dbContext.Database.IsSqlServer())
            {
                return HealthCheckResult.Healthy("Non-SQL provider configured.");
            }

            await dbContext.Database.ExecuteSqlRawAsync("SELECT 1;", cancellationToken);
            return HealthCheckResult.Healthy("SQL Server 2025 connectivity verified.");
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex) when (ex is not OutOfMemoryException)
        {
            return HealthCheckResult.Unhealthy("SQL Server 2025 connectivity check failed.", ex);
        }
    }
}