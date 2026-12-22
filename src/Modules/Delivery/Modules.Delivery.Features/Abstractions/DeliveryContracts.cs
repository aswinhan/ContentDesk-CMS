namespace Modules.Delivery.Features.Abstractions;

public sealed record ApiWebhooksSummaryDto(
    int ActiveTokensCount,
    long MonthlyHits,
    double DeliveryRatePct,
    string LastAliasEvent);

public sealed record ApiTokenDto(
    string Id,
    string Name,
    string ProjectId,
    string ProjectName,
    string ScopeType,
    string ScopeLabel,
    string AccessMode,
    string MaskedPreview,
    string LastUsed,
    long HitCount,
    string CreatedAt);

public sealed record WebhookConfigDto(
    string EndpointUrl,
    string MaskedSecret,
    IReadOnlyList<string> Events);

public sealed record WebhookDeliveryDto(
    string Id,
    string Event,
    int StatusCode,
    int DurationMs,
    string Timestamp,
    string SignaturePreview,
    string EndpointUrl);

public sealed record ApiWebhooksDashboardDto(
    ApiWebhooksSummaryDto Summary,
    IReadOnlyList<ApiTokenDto> Tokens,
    WebhookConfigDto WebhookConfig,
    IReadOnlyList<WebhookDeliveryDto> Deliveries,
    IReadOnlyList<string> AllowedHosts);

public sealed record ProvisionTokenRequest(
    string Name,
    Guid ProjectId,
    string ScopeType,
    string? EnvName,
    string AccessMode);

public sealed record ProvisionTokenResponseDto(
    ApiTokenDto Token,
    string PlainTextToken);

public sealed record SaveWebhookRequest(
    string EndpointUrl,
    IReadOnlyList<string> Events);

public sealed record PingWebhookRequest(string? EndpointUrl);

public sealed record WebhookHostsResponseDto(IReadOnlyList<string> AllowedWebhookHosts);
public sealed record AddWebhookHostRequest(string Host);

public sealed record DeliveryHttpPayloadResult(
    int StatusCode,
    string ETag,
    string? JsonBody);

public sealed record OfflineExportFileResult(
    byte[] Content,
    string ContentType,
    string FileName);
