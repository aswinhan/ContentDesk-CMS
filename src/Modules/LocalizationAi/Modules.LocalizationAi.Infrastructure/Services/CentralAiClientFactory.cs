namespace Modules.LocalizationAi.Infrastructure.Services;

public sealed record ResolvedAiClientSession(
    IChatClient ChatClient,
    AiProviderType ProviderType,
    string ModelDeploymentName,
    string EndpointUrl,
    decimal Temperature,
    string DefaultFormality,
    bool EnforceSymbolLock,
    SemaphoreSlim ConcurrencyLimiter);

public interface ICentralAiClientFactory
{
    Task<ResolvedAiClientSession> CreateClientAsync(
        AiProviderType? providerOverride = null,
        string? endpointOverride = null,
        CancellationToken cancellationToken = default);

    Task EvictProviderCacheAsync(CancellationToken cancellationToken = default);
}

internal sealed class CentralAiClientFactory(
    IServiceProvider serviceProvider,
    LocalizationAiDbContext dbContext,
    HybridCache hybridCache,
    IDataProtectionProvider dataProtectionProvider,
    ILoggerFactory loggerFactory,
    TimeProvider timeProvider) : ICentralAiClientFactory
{
    public const string ProviderCacheKey = "ai:provider-config:singleton";
    public const string ProviderCacheTag = "ai:provider-config";
    private const string ProtectorPurpose = "ContentDesk.LocalizationAi.ProviderApiKey.v1";

    private static readonly SemaphoreSlim SharedConcurrencyLimiter = new(4, 4);

    internal sealed record CachedProviderConfig(
        AiProviderType ProviderName,
        string ModelDeploymentName,
        string EndpointUrl,
        string EncryptedApiKey,
        decimal Temperature,
        string DefaultFormality,
        bool EnforceSymbolLock);

    public async Task<ResolvedAiClientSession> CreateClientAsync(
        AiProviderType? providerOverride = null,
        string? endpointOverride = null,
        CancellationToken cancellationToken = default)
    {
        var cached = await hybridCache.GetOrCreateAsync(
            ProviderCacheKey,
            async cancel =>
            {
                var entity = await dbContext.AiProviderConfigurations
                    .AsNoTracking()
                    .FirstOrDefaultAsync(c => c.Id == AiProviderConfiguration.WellKnownId, cancel)
                    ?? AiProviderConfiguration.CreateDefault(timeProvider.GetUtcNow());

                return new CachedProviderConfig(
                    entity.ProviderName,
                    entity.ModelDeploymentName,
                    entity.EndpointUrl,
                    entity.EncryptedApiKey,
                    entity.Temperature,
                    entity.DefaultFormality,
                    entity.EnforceSymbolLock);
            },
            tags: [ProviderCacheTag],
            cancellationToken: cancellationToken);

        var provider = providerOverride ?? cached.ProviderName;
        var endpoint = string.IsNullOrWhiteSpace(endpointOverride) ? cached.EndpointUrl : endpointOverride.Trim();

        // Allow tests to inject a deterministic fake IChatClient via DI without cloud spend
        var testOverride = serviceProvider.GetService<IChatClient>();
        if (testOverride is not null)
        {
            return new ResolvedAiClientSession(
                testOverride,
                provider,
                cached.ModelDeploymentName,
                endpoint,
                cached.Temperature,
                cached.DefaultFormality,
                cached.EnforceSymbolLock,
                SharedConcurrencyLimiter);
        }

        var decryptedApiKey = DecryptApiKey(cached.EncryptedApiKey);
        var rawClient = BuildProviderChatClient(provider, cached.ModelDeploymentName, endpoint, decryptedApiKey);
        var pipelineClient = rawClient
            .AsBuilder()
            .UseLogging(loggerFactory)
            .Build();

        return new ResolvedAiClientSession(
            pipelineClient,
            provider,
            cached.ModelDeploymentName,
            endpoint,
            cached.Temperature,
            cached.DefaultFormality,
            cached.EnforceSymbolLock,
            SharedConcurrencyLimiter);
    }

    public async Task EvictProviderCacheAsync(CancellationToken cancellationToken = default)
    {
        await hybridCache.RemoveByTagAsync(ProviderCacheTag, cancellationToken);
        await hybridCache.RemoveAsync(ProviderCacheKey, cancellationToken);
    }

    private string DecryptApiKey(string encryptedApiKey)
    {
        if (string.IsNullOrWhiteSpace(encryptedApiKey))
        {
            return string.Empty;
        }

        var protector = dataProtectionProvider.CreateProtector(ProtectorPurpose);
        return protector.Unprotect(encryptedApiKey);
    }

    private static IChatClient BuildProviderChatClient(
        AiProviderType provider,
        string modelDeploymentName,
        string endpointUrl,
        string rawApiKey)
    {
        if (provider == AiProviderType.Ollama)
        {
            var ollamaUri = new Uri(string.IsNullOrWhiteSpace(endpointUrl) ? "http://localhost:11434" : endpointUrl);
            return new OllamaApiClient(ollamaUri, modelDeploymentName);
        }

        var credential = new ApiKeyCredential(string.IsNullOrWhiteSpace(rawApiKey) ? "missing-api-key" : rawApiKey);
        var options = new OpenAIClientOptions();
        if (!string.IsNullOrWhiteSpace(endpointUrl) && Uri.TryCreate(endpointUrl, UriKind.Absolute, out var customEndpoint))
        {
            options.Endpoint = customEndpoint;
        }

        var openAiClient = new OpenAIClient(credential, options);
        return openAiClient.GetChatClient(modelDeploymentName).AsIChatClient();
    }
}
