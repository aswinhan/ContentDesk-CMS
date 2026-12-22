namespace Modules.SystemOperations.Infrastructure.HealthChecks;

internal sealed class BackupDirectoryHealthCheck(IOptions<BackupStorageOptions> options) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        var directory = options.Value.ResolveEffectiveHostDirectory();
        if (string.IsNullOrWhiteSpace(directory) || !Directory.Exists(directory))
        {
            return HealthCheckResult.Unhealthy($"Configured backup directory '{directory}' does not exist.");
        }

        var probeFile = Path.Combine(directory, $".cd_health_{Guid.NewGuid():N}.tmp");
        try
        {
            await File.WriteAllTextAsync(probeFile, "ok", cancellationToken);
            File.Delete(probeFile);
            return HealthCheckResult.Healthy($"Backup directory '{directory}' exists and is writable.");
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            return HealthCheckResult.Unhealthy($"Backup directory '{directory}' is not writable.", ex);
        }
    }
}