namespace Modules.Delivery.Domain.Entities;

public sealed class WebhookDeliveryLog : Entity
{
    private WebhookDeliveryLog()
    {
    }

    public Guid WebhookEndpointId { get; private set; }
    public string EventType { get; private set; } = string.Empty;
    public string EndpointUrl { get; private set; } = string.Empty;
    public int StatusCode { get; private set; }
    public int DurationMs { get; private set; }
    public string SignatureHeaderPreview { get; private set; } = string.Empty;
    public bool Succeeded { get; private set; }
    public string? ErrorMessage { get; private set; }
    public int AttemptCount { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static WebhookDeliveryLog Create(
        Guid id,
        Guid webhookEndpointId,
        string eventType,
        string endpointUrl,
        int statusCode,
        int durationMs,
        string signatureHeaderPreview,
        bool succeeded,
        string? errorMessage,
        int attemptCount,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(webhookEndpointId);
        Guard.AgainstNullOrWhiteSpace(eventType);
        Guard.AgainstNullOrWhiteSpace(endpointUrl);

        return new WebhookDeliveryLog
        {
            Id = id,
            WebhookEndpointId = webhookEndpointId,
            EventType = eventType.Trim(),
            EndpointUrl = endpointUrl.Trim(),
            StatusCode = statusCode,
            DurationMs = Math.Max(0, durationMs),
            SignatureHeaderPreview = signatureHeaderPreview ?? string.Empty,
            Succeeded = succeeded,
            ErrorMessage = string.IsNullOrWhiteSpace(errorMessage) ? null : errorMessage.Trim(),
            AttemptCount = Math.Max(1, attemptCount),
            CreatedAtUtc = utcNow
        };
    }
}

public sealed class WebhookAllowedHost : Entity
{
    private WebhookAllowedHost()
    {
    }

    public string HostnamePattern { get; private set; } = string.Empty;
    public Guid? CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static WebhookAllowedHost Create(
        Guid id,
        string hostnamePattern,
        Guid? createdByUserId,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(hostnamePattern);

        return new WebhookAllowedHost
        {
            Id = id,
            HostnamePattern = hostnamePattern.Trim().ToLowerInvariant(),
            CreatedByUserId = createdByUserId,
            CreatedAtUtc = utcNow
        };
    }

    public bool MatchesHost(string host)
    {
        if (string.IsNullOrWhiteSpace(host))
        {
            return false;
        }

        var normalized = host.Trim().ToLowerInvariant();
        if (HostnamePattern.StartsWith("*.", StringComparison.Ordinal))
        {
            var suffix = HostnamePattern[1..]; // ".abb.com"
            return normalized.EndsWith(suffix, StringComparison.Ordinal) && normalized.Length > suffix.Length;
        }

        return string.Equals(normalized, HostnamePattern, StringComparison.Ordinal);
    }
}
