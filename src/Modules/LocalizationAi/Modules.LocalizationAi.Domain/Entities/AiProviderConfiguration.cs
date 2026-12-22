namespace Modules.LocalizationAi.Domain.Entities;

public enum AiProviderType
{
    AzureOpenAI = 0,
    OpenAI = 1,
    Ollama = 2,
    Gemini = 3
}

public sealed class AiProviderConfiguration : Entity
{
    public static readonly Guid WellKnownId = Guid.Parse("70000000-0000-0000-0000-000000000001");

    private AiProviderConfiguration()
    {
    }

    public AiProviderType ProviderName { get; private set; }
    public string ModelDeploymentName { get; private set; } = string.Empty;
    public string EndpointUrl { get; private set; } = string.Empty;
    public string EncryptedApiKey { get; private set; } = string.Empty;
    public string MaskedApiKeyPreview { get; private set; } = string.Empty;
    public decimal Temperature { get; private set; }
    public string DefaultFormality { get; private set; } = string.Empty;
    public bool EnforceSymbolLock { get; private set; } = true;
    public bool EnforceHumanLqaGate { get; private set; } = true;
    public string ConnectionStatus { get; private set; } = "Connected";
    public int LastLatencyMs { get; private set; }
    public DateTimeOffset? LastTestedAtUtc { get; private set; }
    public Guid? UpdatedByUserId { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static AiProviderConfiguration CreateDefault(DateTimeOffset utcNow) =>
        new()
        {
            Id = WellKnownId,
            ProviderName = AiProviderType.Ollama,
            ModelDeploymentName = "qwen2.5:14b-instruct",
            EndpointUrl = "http://localhost:11434",
            EncryptedApiKey = string.Empty,
            MaskedApiKeyPreview = "••••••••••••••••",
            Temperature = 0.15m,
            DefaultFormality = "Technical / Standard",
            EnforceSymbolLock = true,
            EnforceHumanLqaGate = true,
            ConnectionStatus = "Connected",
            LastLatencyMs = 0,
            UpdatedAtUtc = utcNow
        };

    public void Update(
        AiProviderType providerName,
        string modelDeploymentName,
        string endpointUrl,
        string? encryptedApiKey,
        string? maskedApiKeyPreview,
        decimal temperature,
        string defaultFormality,
        bool enforceSymbolLock,
        Guid? updatedByUserId,
        DateTimeOffset utcNow)
    {
        Guard.AgainstNullOrWhiteSpace(modelDeploymentName);
        Guard.AgainstNullOrWhiteSpace(endpointUrl);
        Guard.AgainstNullOrWhiteSpace(defaultFormality);

        ProviderName = providerName;
        ModelDeploymentName = modelDeploymentName.Trim();
        EndpointUrl = endpointUrl.Trim();
        if (encryptedApiKey is not null)
        {
            EncryptedApiKey = encryptedApiKey;
        }

        if (!string.IsNullOrWhiteSpace(maskedApiKeyPreview))
        {
            MaskedApiKeyPreview = maskedApiKeyPreview.Trim();
        }

        Temperature = Math.Clamp(temperature, 0.0m, 1.0m);
        DefaultFormality = defaultFormality.Trim();
        EnforceSymbolLock = enforceSymbolLock;
        EnforceHumanLqaGate = true; // Locked invariant
        UpdatedByUserId = updatedByUserId;
        UpdatedAtUtc = utcNow;
    }

    public void RecordHealthCheck(bool isHealthy, int latencyMs, DateTimeOffset utcNow)
    {
        ConnectionStatus = isHealthy ? "Connected" : "Degraded";
        LastLatencyMs = Math.Max(0, latencyMs);
        LastTestedAtUtc = utcNow;
    }

    public static string MaskSecret(string? rawApiKey)
    {
        if (string.IsNullOrWhiteSpace(rawApiKey))
        {
            return "••••••••••••••••";
        }

        var trimmed = rawApiKey.Trim();
        if (trimmed.Length <= 8)
        {
            return new string('•', 16);
        }

        return $"{trimmed[..6]}{new string('•', 16)}{trimmed[^4..]}";
    }
}
