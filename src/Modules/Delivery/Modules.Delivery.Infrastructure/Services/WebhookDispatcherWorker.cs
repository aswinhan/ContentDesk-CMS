namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class WebhookDispatcherWorker(
    WebhookDispatchChannel channel,
    IServiceScopeFactory scopeFactory,
    ILogger<WebhookDispatcherWorker> logger) : BackgroundService
{
    public const string HttpClientName = "WebhookDispatcher";

    [LoggerMessage(Level = LogLevel.Warning, Message = "Webhook dispatch failed for event {EventType}.")]
    private static partial void LogDispatchFailed(ILogger logger, Exception exception, string eventType);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var message in channel.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var sender = scope.ServiceProvider.GetRequiredService<WebhookDeliverySender>();
                await sender.DispatchAsync(message, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                LogDispatchFailed(logger, ex, message.EventType);
            }
        }
    }
}

internal sealed class WebhookDeliverySender(
    DeliveryDbContext dbContext,
    IWebhookSsrfGuard ssrfGuard,
    IHttpClientFactory httpClientFactory,
    IDataProtectionProvider dataProtectionProvider,
    TimeProvider timeProvider)
{
    public const string SecretProtectorPurpose = "ContentDesk.Delivery.WebhookSigningSecret.v1";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task DispatchAsync(WebhookDispatchMessage message, CancellationToken cancellationToken)
    {
        var endpoint = await dbContext.WebhookEndpoints
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.IsActive, cancellationToken);

        if (endpoint is null)
        {
            return;
        }

        var subscribedEvents = ParseEvents(endpoint.SubscribedEventsJson);
        if (!subscribedEvents.Contains(message.EventType, StringComparer.OrdinalIgnoreCase))
        {
            return;
        }

        await SendSignedWebhookAsync(endpoint, endpoint.EndpointUrl, message, cancellationToken);
    }

    public async Task<WebhookDeliveryLog> SendSignedWebhookAsync(
        WebhookEndpoint endpoint,
        string targetUrl,
        WebhookDispatchMessage message,
        CancellationToken cancellationToken)
    {
        var ssrfResult = await ssrfGuard.ValidateUrlAsync(targetUrl, requireAllowlist: true, cancellationToken);
        var utcNow = timeProvider.GetUtcNow();
        var bodyJson = JsonSerializer.Serialize(new
        {
            @event = message.EventType,
            projectId = message.ProjectId,
            environmentId = message.EnvironmentId,
            containerId = message.ContainerId,
            targetKey = message.TargetKey,
            summary = message.Summary,
            occurredAtUtc = message.OccurredAtUtc
        }, JsonOptions);

        var secretBytes = DecryptSecretBytes(endpoint.EncryptedSigningSecret);
        var (headerValue, preview) = WebhookSignatureHelper.ComputeSignatureHeader(
            secretBytes, utcNow.ToUnixTimeSeconds(), bodyJson);

        if (ssrfResult.IsFailure)
        {
            var blockedLog = WebhookDeliveryLog.Create(
                Guid.NewGuid(), endpoint.Id, message.EventType, targetUrl,
                0, 0, preview, false, ssrfResult.Error.Description, 1, utcNow);
            dbContext.WebhookDeliveryLogs.Add(blockedLog);
            await dbContext.SaveChangesAsync(cancellationToken);
            return blockedLog;
        }

        var started = Stopwatch.GetTimestamp();
        var statusCode = 0;
        var succeeded = false;
        string? errorMessage = null;

        try
        {
            var client = httpClientFactory.CreateClient(WebhookDispatcherWorker.HttpClientName);
            using var request = new HttpRequestMessage(HttpMethod.Post, ssrfResult.Value)
            {
                Content = new StringContent(bodyJson, Encoding.UTF8, "application/json")
            };
            request.Headers.TryAddWithoutValidation("X-ContentDesk-Signature", headerValue);
            request.Headers.TryAddWithoutValidation("X-ContentDesk-Event", message.EventType);

            using var response = await client.SendAsync(request, cancellationToken);
            statusCode = (int)response.StatusCode;
            succeeded = response.IsSuccessStatusCode;
            if (!succeeded)
            {
                errorMessage = $"HTTP {statusCode} {response.ReasonPhrase}";
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            errorMessage = ex.Message;
        }

        var durationMs = Math.Max(1, (int)Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        var log = WebhookDeliveryLog.Create(
            Guid.NewGuid(), endpoint.Id, message.EventType, targetUrl,
            statusCode, durationMs, preview, succeeded, errorMessage, 1, utcNow);

        dbContext.WebhookDeliveryLogs.Add(log);
        await dbContext.SaveChangesAsync(cancellationToken);
        return log;
    }

    private byte[] DecryptSecretBytes(string encrypted)
    {
        if (string.IsNullOrWhiteSpace(encrypted))
        {
            return Encoding.UTF8.GetBytes("whsec_default_dev_secret");
        }

        var protector = dataProtectionProvider.CreateProtector(SecretProtectorPurpose);
        return Encoding.UTF8.GetBytes(protector.Unprotect(encrypted));
    }

    private static string[] ParseEvents(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<string[]>(json, JsonOptions) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }
}
