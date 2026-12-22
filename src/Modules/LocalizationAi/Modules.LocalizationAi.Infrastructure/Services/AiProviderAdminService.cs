namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class AiProviderAdminService(
    LocalizationAiDbContext dbContext,
    ICentralAiClientFactory clientFactory,
    IDataProtectionProvider dataProtectionProvider,
    ICurrentUserContext currentUserContext,
    IActivityAuditPublicApi auditApi,
    TimeProvider timeProvider) : IAiProviderAdminService
{
    private const string ProtectorPurpose = "ContentDesk.LocalizationAi.ProviderApiKey.v1";

    public async Task<AiProviderConfigDto> GetConfigAsync(CancellationToken cancellationToken = default)
    {
        var entity = await dbContext.AiProviderConfigurations
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == AiProviderConfiguration.WellKnownId, cancellationToken)
            ?? AiProviderConfiguration.CreateDefault(timeProvider.GetUtcNow());

        return MapToDto(entity);
    }

    public async Task<Result<AiProviderConfigDto>> UpdateConfigAsync(
        UpdateAiProviderRequest request,
        CancellationToken cancellationToken = default)
    {
        var utcNow = timeProvider.GetUtcNow();
        var entity = await dbContext.AiProviderConfigurations
            .FirstOrDefaultAsync(c => c.Id == AiProviderConfiguration.WellKnownId, cancellationToken);

        if (entity is null)
        {
            entity = AiProviderConfiguration.CreateDefault(utcNow);
            dbContext.AiProviderConfigurations.Add(entity);
        }

        var prevProvider = FormatProviderDisplay(entity.ProviderName);
        var prevModel = entity.ModelDeploymentName;
        var prevEndpoint = entity.EndpointUrl;

        var nextProvider = ParseProviderType(request.Provider, entity.ProviderName);
        var nextModel = string.IsNullOrWhiteSpace(request.ModelDeployment) ? entity.ModelDeploymentName : request.ModelDeployment.Trim();
        var nextEndpoint = string.IsNullOrWhiteSpace(request.EndpointUrl) ? entity.EndpointUrl : request.EndpointUrl.Trim();
        var nextFormality = string.IsNullOrWhiteSpace(request.RegisterTone) ? entity.DefaultFormality : request.RegisterTone.Trim();
        var nextSymbolLock = request.StrictSymbolLock ?? entity.EnforceSymbolLock;

        var nextTemperature = entity.Temperature;
        if (!string.IsNullOrWhiteSpace(request.Temperature) &&
            decimal.TryParse(request.Temperature, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsedTemp))
        {
            nextTemperature = Math.Clamp(parsedTemp, 0m, 1m);
        }

        string? nextEncryptedKey = null;
        string? nextMaskedPreview = null;
        if (!string.IsNullOrWhiteSpace(request.RawApiKey) && !request.RawApiKey.Contains('•', StringComparison.Ordinal))
        {
            var protector = dataProtectionProvider.CreateProtector(ProtectorPurpose);
            nextEncryptedKey = protector.Protect(request.RawApiKey.Trim());
            nextMaskedPreview = AiProviderConfiguration.MaskSecret(request.RawApiKey);
        }

        entity.Update(
            nextProvider, nextModel, nextEndpoint, nextEncryptedKey, nextMaskedPreview,
            nextTemperature, nextFormality, nextSymbolLock, currentUserContext.UserId, utcNow);

        await dbContext.SaveChangesAsync(cancellationToken);
        await clientFactory.EvictProviderCacheAsync(cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "admin@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, null, "Platform", null, "Platform", null,
                "AI_PROVIDER_CONFIG_UPDATED", "ai.provider.configuration",
                $"{prevProvider} ({prevModel})",
                $"{FormatProviderDisplay(entity.ProviderName)} ({entity.ModelDeploymentName})",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null,
                new JsonObject
                {
                    ["provider"] = FormatProviderDisplay(entity.ProviderName),
                    ["modelDeployment"] = entity.ModelDeploymentName,
                    ["endpointUrl"] = entity.EndpointUrl,
                    ["previousEndpointUrl"] = prevEndpoint,
                    ["apiKey"] = "[REDACTED]",
                    ["enforceHumanLqaGate"] = true
                }),
            cancellationToken);

        return Result.Success(MapToDto(entity));
    }
}
