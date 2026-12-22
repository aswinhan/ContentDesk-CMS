namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class ApiWebhooksService
{
    public async Task<Result<WebhookConfigDto>> SaveWebhookAsync(
        SaveWebhookRequest request,
        CancellationToken cancellationToken = default)
    {
        var ssrfCheck = await ssrfGuard.ValidateUrlAsync(request.EndpointUrl, requireAllowlist: true, cancellationToken);
        if (ssrfCheck.IsFailure)
        {
            return Result.Failure<WebhookConfigDto>(ssrfCheck.Error);
        }

        var utcNow = timeProvider.GetUtcNow();
        var events = (request.Events ?? []).Where(e => !string.IsNullOrWhiteSpace(e)).Select(e => e.Trim()).Distinct().ToArray();
        var eventsJson = JsonSerializer.Serialize(events, JsonOptions);

        var endpoint = await dbContext.WebhookEndpoints.FirstOrDefaultAsync(e => e.Id == WebhookEndpoint.DefaultWorkspaceEndpointId, cancellationToken)
            ?? await dbContext.WebhookEndpoints.FirstOrDefaultAsync(cancellationToken);

        if (endpoint is null)
        {
            var rawSecret = $"whsec_{Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(24))}";
            var protector = dataProtectionProvider.CreateProtector(WebhookDeliverySender.SecretProtectorPurpose);
            endpoint = WebhookEndpoint.Create(
                WebhookEndpoint.DefaultWorkspaceEndpointId, null, ssrfCheck.Value.ToString(),
                protector.Protect(rawSecret), WebhookEndpoint.MaskSecret(rawSecret), eventsJson,
                currentUserContext.UserId, utcNow);
            dbContext.WebhookEndpoints.Add(endpoint);
        }
        else
        {
            endpoint.UpdateConfiguration(ssrfCheck.Value.ToString(), eventsJson, currentUserContext.UserId, utcNow);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, null, "Platform", null, "Platform", null,
                "WEBHOOK_CONFIG_UPDATED", ssrfCheck.Value.Host, "—", $"{events.Length} event(s)",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(new WebhookConfigDto(endpoint.EndpointUrl, endpoint.MaskedSecret, events));
    }

    public async Task<Result<WebhookDeliveryDto>> PingWebhookAsync(
        string? endpointUrlOverride,
        CancellationToken cancellationToken = default)
    {
        var endpoint = await dbContext.WebhookEndpoints.FirstOrDefaultAsync(e => e.IsActive, cancellationToken);
        var utcNow = timeProvider.GetUtcNow();
        var targetUrl = string.IsNullOrWhiteSpace(endpointUrlOverride)
            ? (endpoint?.EndpointUrl ?? "https://hooks.abb.com/contentdesk/events")
            : endpointUrlOverride.Trim();

        var ssrfCheck = await ssrfGuard.ValidateUrlAsync(targetUrl, requireAllowlist: true, cancellationToken);
        if (ssrfCheck.IsFailure)
        {
            return Result.Failure<WebhookDeliveryDto>(ssrfCheck.Error);
        }

        if (endpoint is null)
        {
            var rawSecret = $"whsec_{Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(24))}";
            var protector = dataProtectionProvider.CreateProtector(WebhookDeliverySender.SecretProtectorPurpose);
            endpoint = WebhookEndpoint.Create(
                WebhookEndpoint.DefaultWorkspaceEndpointId, null,
                ssrfCheck.Value.ToString(),
                protector.Protect(rawSecret), WebhookEndpoint.MaskSecret(rawSecret),
                "[\"production.alias_switched\",\"hotfix.applied\",\"import.completed\"]",
                currentUserContext.UserId, utcNow);
            dbContext.WebhookEndpoints.Add(endpoint);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var msg = new WebhookDispatchMessage(
            "webhook.test_ping",
            currentUserContext.AccessibleProjectIds.FirstOrDefault(),
            currentUserContext.AccessibleEnvironmentIds.FirstOrDefault(),
            null, "webhook.ping", "ContentDesk CMS signed webhook connectivity test.", utcNow);

        var log = await webhookDeliverySender.SendSignedWebhookAsync(endpoint, targetUrl, msg, cancellationToken);
        return Result.Success(MapDeliveryDto(log));
    }
}
