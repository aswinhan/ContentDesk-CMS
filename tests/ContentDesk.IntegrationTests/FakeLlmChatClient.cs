namespace ContentDesk.IntegrationTests;

internal sealed class FakeLlmChatClient : IChatClient
{
    private int _callCounter;
    public List<float?> Temperatures { get; } = [];
    public List<string> ModeHistory { get; } = [];
    public List<string> RequestedKeys { get; } = [];

    public Task<ChatResponse> GetResponseAsync(
        IEnumerable<ChatMessage> messages,
        ChatOptions? options = null,
        CancellationToken cancellationToken = default)
    {
        var callNum = Interlocked.Increment(ref _callCounter);
        Temperatures.Add(options?.Temperature);

        var userText = messages.LastOrDefault(m => m.Role == ChatRole.User)?.Text ?? string.Empty;
        if (userText.Contains("Respond with OK", StringComparison.OrdinalIgnoreCase))
        {
            return Task.FromResult(new ChatResponse(new ChatMessage(ChatRole.Assistant, "OK")));
        }

        var doc = JsonNode.Parse(userText)!;
        var mode = doc["mode"]?.GetValue<string>() ?? "TRANSLATE_BATCH";
        ModeHistory.Add(mode);
        var segments = doc["segments"]!.AsArray();

        var outputs = new List<object>();
        foreach (var seg in segments)
        {
            var keyId = seg!["keyIdentifier"]!.GetValue<string>();
            var masked = seg["maskedSource"]!.GetValue<string>();
            RequestedKeys.Add(keyId);

            // On first non-repair pass, intentionally drop [T0] to verify the 1-retry Temp=0 repair pass!
            var translated = mode == "TRANSLATE_BATCH" && callNum <= 2 && masked.Contains("[T0]", StringComparison.Ordinal)
                ? masked.Replace("[T0]", "BROKEN_TOKEN", StringComparison.Ordinal)
                : $"[DE] {masked}";

            outputs.Add(new
            {
                keyIdentifier = keyId,
                maskedTranslation = translated,
                aiConfidenceScore = 95,
                critiqueReason = (string?)null
            });
        }

        var responseJson = JsonSerializer.Serialize(new { segments = outputs });
        return Task.FromResult(new ChatResponse(new ChatMessage(ChatRole.Assistant, responseJson)));
    }

    public IAsyncEnumerable<ChatResponseUpdate> GetStreamingResponseAsync(
        IEnumerable<ChatMessage> messages,
        ChatOptions? options = null,
        CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public object? GetService(Type serviceType, object? serviceKey = null) =>
        serviceType == typeof(IChatClient) ? this : null;

    public void Dispose()
    {
    }
}
