namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class ApiWebhooksService(
    DeliveryDbContext dbContext,
    ApiTokenAuthService tokenAuthService,
    TokenHitCounterService hitCounterService,
    IWebhookSsrfGuard ssrfGuard,
    WebhookDeliverySender webhookDeliverySender,
    IWorkspacePublicApi workspacePublicApi,
    IDataProtectionProvider dataProtectionProvider,
    ICurrentUserContext currentUserContext,
    IActivityAuditPublicApi auditApi,
    TimeProvider timeProvider) : IApiWebhooksService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<ApiWebhooksDashboardDto> GetDashboardAsync(CancellationToken cancellationToken = default)
    {
        var accessibleProjects = currentUserContext.AccessibleProjectIds;
        var isAdmin = currentUserContext.IsAdmin;
        var tokens = await dbContext.ApiAccessTokens
            .AsNoTracking()
            .Where(t => !t.IsRevoked && (isAdmin || accessibleProjects.Contains(t.ProjectId)))
            .OrderByDescending(t => t.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var projectNames = new Dictionary<Guid, string>();
        foreach (var pid in tokens.Select(t => t.ProjectId).Distinct())
        {
            projectNames[pid] = (await workspacePublicApi.GetProjectByIdAsync(pid, cancellationToken))?.Name ?? "Project";
        }

        var tokenDtos = tokens.Select(t => MapTokenDto(
            t, projectNames.GetValueOrDefault(t.ProjectId, "Project"), hitCounterService.GetPendingHits(t.Id))).ToArray();
        var totalHits = tokenDtos.Sum(t => t.HitCount);

        var endpoint = await dbContext.WebhookEndpoints.AsNoTracking().FirstOrDefaultAsync(e => e.IsActive, cancellationToken);
        var logs = await dbContext.WebhookDeliveryLogs
            .AsNoTracking()
            .OrderByDescending(l => l.CreatedAtUtc)
            .Take(25)
            .ToListAsync(cancellationToken);

        var allowedHosts = await dbContext.WebhookAllowedHosts
            .AsNoTracking()
            .OrderBy(h => h.HostnamePattern)
            .Select(h => h.HostnamePattern)
            .ToArrayAsync(cancellationToken);

        var deliveryRate = logs.Count == 0 ? 100.0 : Math.Round(100.0 * logs.Count(l => l.Succeeded) / logs.Count, 1);
        var lastAliasLog = logs.FirstOrDefault(l => l.EventType == "production.alias_switched");

        var summary = new ApiWebhooksSummaryDto(
            tokenDtos.Length, totalHits, deliveryRate,
            lastAliasLog?.CreatedAtUtc.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture) ?? "None");

        var webhookConfig = endpoint is not null
            ? new WebhookConfigDto(endpoint.EndpointUrl, endpoint.MaskedSecret, ParseEvents(endpoint.SubscribedEventsJson))
            : new WebhookConfigDto("https://hooks.abb.com/contentdesk/events", "whsec_••••••••••••••••",
                ["production.alias_switched", "hotfix.applied", "import.completed"]);

        return new ApiWebhooksDashboardDto(summary, tokenDtos, webhookConfig, logs.Select(MapDeliveryDto).ToArray(), allowedHosts);
    }

    private static ApiTokenDto MapTokenDto(ApiAccessToken token, string projectName, long pendingHits) =>
        new(
            token.Id.ToString("D"), token.Name, token.ProjectId.ToString("D"), projectName,
            token.ScopeType == TokenScopeType.ProductionAlias ? "production_alias" : "explicit_env",
            token.EnvironmentNameSnapshot,
            token.AccessMode == TokenAccessMode.ReadWrite ? "Read-Write" : "Read-Only",
            token.MaskedPreview,
            token.LastUsedAtUtc?.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture) ?? "Never",
            token.HitCount + pendingHits,
            token.CreatedAtUtc.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));

    private static WebhookDeliveryDto MapDeliveryDto(WebhookDeliveryLog log) =>
        new(
            log.Id.ToString("D"), log.EventType, log.StatusCode, log.DurationMs,
            log.CreatedAtUtc.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            log.SignatureHeaderPreview, log.EndpointUrl);

    private static string[] ParseEvents(string json)
    {
        try { return JsonSerializer.Deserialize<string[]>(json, JsonOptions) ?? []; }
        catch (JsonException) { return []; }
    }
}
