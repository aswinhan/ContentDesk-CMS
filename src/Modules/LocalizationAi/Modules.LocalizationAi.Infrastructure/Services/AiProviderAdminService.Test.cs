namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class AiProviderAdminService
{
    public async Task<Result<TestAiProviderResponseDto>> TestConnectionAsync(
        string? providerOverride,
        string? endpointUrlOverride,
        CancellationToken cancellationToken = default)
    {
        var parsedProvider = string.IsNullOrWhiteSpace(providerOverride)
            ? (AiProviderType?)null
            : ParseProviderType(providerOverride, AiProviderType.Ollama);

        var session = await clientFactory.CreateClientAsync(parsedProvider, endpointUrlOverride, cancellationToken);
        var started = Stopwatch.GetTimestamp();

        try
        {
            await session.ConcurrencyLimiter.WaitAsync(cancellationToken);
            try
            {
                var options = new ChatOptions { Temperature = 0f, MaxOutputTokens = 16 };
                await session.ChatClient.GetResponseAsync(
                    [new ChatMessage(ChatRole.User, "Respond with OK")],
                    options,
                    cancellationToken);
            }
            finally
            {
                session.ConcurrencyLimiter.Release();
            }

            var latencyMs = Math.Max(1, (int)Stopwatch.GetElapsedTime(started).TotalMilliseconds);
            var utcNow = timeProvider.GetUtcNow();

            var entity = await dbContext.AiProviderConfigurations
                .FirstOrDefaultAsync(c => c.Id == AiProviderConfiguration.WellKnownId, cancellationToken);
            if (entity is not null)
            {
                entity.RecordHealthCheck(true, latencyMs, utcNow);
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            return Result.Success(new TestAiProviderResponseDto(
                true,
                FormatProviderDisplay(session.ProviderType),
                session.EndpointUrl,
                latencyMs,
                utcNow.ToString("yyyy-MM-dd HH:mm:ss 'UTC'", CultureInfo.InvariantCulture)));
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            var latencyMs = Math.Max(1, (int)Stopwatch.GetElapsedTime(started).TotalMilliseconds);
            var entity = await dbContext.AiProviderConfigurations
                .FirstOrDefaultAsync(c => c.Id == AiProviderConfiguration.WellKnownId, cancellationToken);
            if (entity is not null)
            {
                entity.RecordHealthCheck(false, latencyMs, timeProvider.GetUtcNow());
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            return Result.Failure<TestAiProviderResponseDto>(
                Error.Failure("LocalizationAi.ProviderConnectionFailed", $"AI provider health check failed: {ex.Message}"));
        }
    }

    private static AiProviderConfigDto MapToDto(AiProviderConfiguration entity) =>
        new(
            FormatProviderDisplay(entity.ProviderName),
            entity.ModelDeploymentName,
            entity.EndpointUrl,
            entity.MaskedApiKeyPreview,
            string.Empty,
            entity.Temperature.ToString("0.00", CultureInfo.InvariantCulture),
            entity.DefaultFormality,
            entity.EnforceSymbolLock,
            true,
            true,
            entity.ConnectionStatus,
            entity.LastLatencyMs,
            entity.LastTestedAtUtc?.ToString("yyyy-MM-dd HH:mm:ss 'UTC'", CultureInfo.InvariantCulture) ?? "Never");

    private static AiProviderType ParseProviderType(string? raw, AiProviderType fallback)
    {
        if (string.IsNullOrWhiteSpace(raw)) return fallback;
        var normalized = raw.Trim().ToLowerInvariant();
        if (normalized.Contains("azure", StringComparison.Ordinal)) return AiProviderType.AzureOpenAI;
        if (normalized.Contains("ollama", StringComparison.Ordinal)) return AiProviderType.Ollama;
        if (normalized.Contains("gemini", StringComparison.Ordinal)) return AiProviderType.Gemini;
        if (normalized.Contains("openai", StringComparison.Ordinal)) return AiProviderType.OpenAI;
        return fallback;
    }

    private static string FormatProviderDisplay(AiProviderType type) =>
        type switch
        {
            AiProviderType.AzureOpenAI => "Azure OpenAI Enterprise",
            AiProviderType.OpenAI => "OpenAI",
            AiProviderType.Gemini => "Google Gemini",
            _ => "Ollama Local"
        };
}
