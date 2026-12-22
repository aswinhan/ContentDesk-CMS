namespace Modules.Delivery.Domain.Entities;

public sealed class WebhookEndpoint : Entity
{
    public static readonly Guid DefaultWorkspaceEndpointId = Guid.Parse("80000000-0000-0000-0000-000000000001");

    private WebhookEndpoint()
    {
    }

    public Guid? ProjectId { get; private set; }
    public string EndpointUrl { get; private set; } = string.Empty;
    public string EncryptedSigningSecret { get; private set; } = string.Empty;
    public string MaskedSecret { get; private set; } = string.Empty;
    public string SubscribedEventsJson { get; private set; } = "[]";
    public bool IsActive { get; private set; } = true;
    public Guid? UpdatedByUserId { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static WebhookEndpoint Create(
        Guid id,
        Guid? projectId,
        string endpointUrl,
        string encryptedSigningSecret,
        string maskedSecret,
        string subscribedEventsJson,
        Guid? updatedByUserId,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(endpointUrl);

        return new WebhookEndpoint
        {
            Id = id,
            ProjectId = projectId,
            EndpointUrl = endpointUrl.Trim(),
            EncryptedSigningSecret = encryptedSigningSecret ?? string.Empty,
            MaskedSecret = string.IsNullOrWhiteSpace(maskedSecret) ? "whsec_••••••••••••••••" : maskedSecret.Trim(),
            SubscribedEventsJson = string.IsNullOrWhiteSpace(subscribedEventsJson) ? "[]" : subscribedEventsJson,
            IsActive = true,
            UpdatedByUserId = updatedByUserId,
            UpdatedAtUtc = utcNow
        };
    }

    public void UpdateConfiguration(
        string endpointUrl,
        string subscribedEventsJson,
        Guid? updatedByUserId,
        DateTimeOffset utcNow,
        string? encryptedSigningSecret = null,
        string? maskedSecret = null)
    {
        Guard.AgainstNullOrWhiteSpace(endpointUrl);

        EndpointUrl = endpointUrl.Trim();
        SubscribedEventsJson = string.IsNullOrWhiteSpace(subscribedEventsJson) ? "[]" : subscribedEventsJson;
        if (!string.IsNullOrWhiteSpace(encryptedSigningSecret))
        {
            EncryptedSigningSecret = encryptedSigningSecret;
        }

        if (!string.IsNullOrWhiteSpace(maskedSecret))
        {
            MaskedSecret = maskedSecret.Trim();
        }

        IsActive = true;
        UpdatedByUserId = updatedByUserId;
        UpdatedAtUtc = utcNow;
    }

    public static string MaskSecret(string rawSecret)
    {
        if (string.IsNullOrWhiteSpace(rawSecret) || rawSecret.Length < 10)
        {
            return "whsec_••••••••••••••••";
        }

        return $"whsec_{new string('•', 16)}{rawSecret[^4..]}";
    }
}
