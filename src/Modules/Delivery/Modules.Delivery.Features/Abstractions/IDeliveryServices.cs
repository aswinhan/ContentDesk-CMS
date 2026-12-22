namespace Modules.Delivery.Features.Abstractions;

public interface IApiWebhooksService
{
    Task<ApiWebhooksDashboardDto> GetDashboardAsync(CancellationToken cancellationToken = default);

    Task<Result<ProvisionTokenResponseDto>> ProvisionTokenAsync(
        ProvisionTokenRequest request,
        CancellationToken cancellationToken = default);

    Task<Result<bool>> RevokeTokenAsync(
        Guid tokenId,
        CancellationToken cancellationToken = default);

    Task<Result<WebhookConfigDto>> SaveWebhookAsync(
        SaveWebhookRequest request,
        CancellationToken cancellationToken = default);

    Task<Result<WebhookDeliveryDto>> PingWebhookAsync(
        string? endpointUrlOverride,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> GetAllowedHostsAsync(CancellationToken cancellationToken = default);

    Task<Result<WebhookHostsResponseDto>> AddAllowedHostAsync(
        string host,
        CancellationToken cancellationToken = default);

    Task<Result<bool>> RemoveAllowedHostAsync(
        string host,
        CancellationToken cancellationToken = default);
}

public interface IDeliveryEndpointService
{
    Task<Result<DeliveryHttpPayloadResult>> GetContainerDeliveryAsync(
        string projectSlug,
        string envOrAlias,
        string containerSlug,
        string? locale,
        string? format,
        string? include,
        string? ifNoneMatchHeader,
        string? rawAuthorizationHeader,
        CancellationToken cancellationToken = default);

    Task<Result<OfflineExportFileResult>> ExportJsonAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string? locale,
        bool applyFallback,
        bool includeAiDrafts,
        CancellationToken cancellationToken = default);

    Task<Result<OfflineExportFileResult>> ExportXlsxAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        bool includeFallback,
        bool includeAiDrafts,
        CancellationToken cancellationToken = default);

    Task<Result<OfflineExportFileResult>> ExportSvgsZipAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default);
}
