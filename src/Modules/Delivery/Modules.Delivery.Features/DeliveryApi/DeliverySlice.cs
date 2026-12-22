namespace Modules.Delivery.Features.DeliveryApi;

[RequirePermission(PermissionKey.ExportDownload)]
public sealed record ExportJsonQuery(
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    string? Locale,
    bool ApplyFallback,
    bool IncludeAiDrafts) : IQuery<OfflineExportFileResult>, IScopedRequest
{
    Guid? IScopedRequest.ProjectId => ProjectId;
    Guid? IScopedRequest.EnvironmentId => EnvironmentId;
}

[RequirePermission(PermissionKey.ExportDownload)]
public sealed record ExportXlsxQuery(
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    bool IncludeFallback,
    bool IncludeAiDrafts) : IQuery<OfflineExportFileResult>, IScopedRequest
{
    Guid? IScopedRequest.ProjectId => ProjectId;
    Guid? IScopedRequest.EnvironmentId => EnvironmentId;
}

[RequirePermission(PermissionKey.ExportDownload)]
public sealed record ExportSvgsZipQuery(
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId) : IQuery<OfflineExportFileResult>, IScopedRequest
{
    Guid? IScopedRequest.ProjectId => ProjectId;
    Guid? IScopedRequest.EnvironmentId => EnvironmentId;
}

internal sealed class ExportJsonHandler(IDeliveryEndpointService service)
    : IQueryHandler<ExportJsonQuery, OfflineExportFileResult>
{
    public Task<Result<OfflineExportFileResult>> Handle(ExportJsonQuery query, CancellationToken cancellationToken) =>
        service.ExportJsonAsync(query.ProjectId, query.EnvironmentId, query.ContainerId, query.Locale, query.ApplyFallback, query.IncludeAiDrafts, cancellationToken);
}

internal sealed class ExportXlsxHandler(IDeliveryEndpointService service)
    : IQueryHandler<ExportXlsxQuery, OfflineExportFileResult>
{
    public Task<Result<OfflineExportFileResult>> Handle(ExportXlsxQuery query, CancellationToken cancellationToken) =>
        service.ExportXlsxAsync(query.ProjectId, query.EnvironmentId, query.ContainerId, query.IncludeFallback, query.IncludeAiDrafts, cancellationToken);
}

internal sealed class ExportSvgsZipHandler(IDeliveryEndpointService service)
    : IQueryHandler<ExportSvgsZipQuery, OfflineExportFileResult>
{
    public Task<Result<OfflineExportFileResult>> Handle(ExportSvgsZipQuery query, CancellationToken cancellationToken) =>
        service.ExportSvgsZipAsync(query.ProjectId, query.EnvironmentId, query.ContainerId, cancellationToken);
}

internal sealed class DeliveryEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/delivery/projects/{projectSlug}/env/{envOrAlias}/containers/{containerSlug}", async (
            string projectSlug,
            string envOrAlias,
            string containerSlug,
            string? locale,
            string? format,
            string? include,
            HttpContext httpContext,
            IDeliveryEndpointService deliveryService,
            CancellationToken ct) =>
        {
            var authHeader = httpContext.Request.Headers.Authorization.ToString();
            var ifNoneMatch = httpContext.Request.Headers.IfNoneMatch.ToString();
            var result = await deliveryService.GetContainerDeliveryAsync(
                projectSlug, envOrAlias, containerSlug, locale, format, include, ifNoneMatch, authHeader, ct);

            if (result.IsFailure)
            {
                return CustomResults.Problem(result.Error);
            }

            var payload = result.Value;
            httpContext.Response.Headers.ETag = payload.ETag;
            httpContext.Response.Headers.CacheControl = "private, max-age=60";

            return payload.StatusCode == StatusCodes.Status304NotModified
                ? Results.StatusCode(StatusCodes.Status304NotModified)
                : Results.Content(payload.JsonBody ?? "{}", "application/json; charset=utf-8");
        })
        .AllowAnonymous()
        .RequireRateLimiting(RateLimitPolicyNames.DeliveryPolicy)
        .WithTags("Delivery");

        app.MapGet("/delivery/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/export/json", async (
            Guid projectId, Guid environmentId, Guid containerId, string? locale, bool? applyFallback, bool? includeAiDrafts,
            ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new ExportJsonQuery(
                projectId, environmentId, containerId, locale, applyFallback ?? true, includeAiDrafts ?? false), ct);
            return result.Match(
                file => Results.File(file.Content, file.ContentType, file.FileName),
                CustomResults.Problem);
        }).RequireAuthorization().RequireRateLimiting(RateLimitPolicyNames.HeavyOpsPolicy).WithTags("Delivery");

        app.MapGet("/delivery/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/export/xlsx", async (
            Guid projectId, Guid environmentId, Guid containerId, bool? includeFallback, bool? includeAiDrafts,
            ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new ExportXlsxQuery(
                projectId, environmentId, containerId, includeFallback ?? false, includeAiDrafts ?? false), ct);
            return result.Match(
                file => Results.File(file.Content, file.ContentType, file.FileName),
                CustomResults.Problem);
        }).RequireAuthorization().RequireRateLimiting(RateLimitPolicyNames.HeavyOpsPolicy).WithTags("Delivery");

        app.MapGet("/delivery/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/export/svgs-zip", async (
            Guid projectId, Guid environmentId, Guid containerId,
            ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new ExportSvgsZipQuery(projectId, environmentId, containerId), ct);
            return result.Match(
                file => Results.File(file.Content, file.ContentType, file.FileName),
                CustomResults.Problem);
        }).RequireAuthorization().RequireRateLimiting(RateLimitPolicyNames.HeavyOpsPolicy).WithTags("Delivery");
    }
}
