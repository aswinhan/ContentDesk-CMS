namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class ApiWebhooksService
{
    public async Task<IReadOnlyList<string>> GetAllowedHostsAsync(CancellationToken cancellationToken = default) =>
        await dbContext.WebhookAllowedHosts
            .AsNoTracking()
            .OrderBy(h => h.HostnamePattern)
            .Select(h => h.HostnamePattern)
            .ToArrayAsync(cancellationToken);

    public async Task<Result<WebhookHostsResponseDto>> AddAllowedHostAsync(string host, CancellationToken cancellationToken = default)
    {
        var normalized = (host ?? string.Empty).Trim().ToLowerInvariant();
        var exists = await dbContext.WebhookAllowedHosts.AnyAsync(h => h.HostnamePattern == normalized, cancellationToken);
        if (!exists)
        {
            dbContext.WebhookAllowedHosts.Add(WebhookAllowedHost.Create(
                Guid.NewGuid(), normalized, currentUserContext.UserId, timeProvider.GetUtcNow()));
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var all = await GetAllowedHostsAsync(cancellationToken);
        return Result.Success(new WebhookHostsResponseDto(all));
    }

    public async Task<Result<bool>> RemoveAllowedHostAsync(string host, CancellationToken cancellationToken = default)
    {
        var normalized = (host ?? string.Empty).Trim().ToLowerInvariant();
        var entity = await dbContext.WebhookAllowedHosts.FirstOrDefaultAsync(h => h.HostnamePattern == normalized, cancellationToken);
        if (entity is null)
        {
            return Result.Failure<bool>(Error.NotFound("Webhook.HostNotFound", $"Allowed host '{normalized}' was not found."));
        }

        dbContext.WebhookAllowedHosts.Remove(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(true);
    }
}
