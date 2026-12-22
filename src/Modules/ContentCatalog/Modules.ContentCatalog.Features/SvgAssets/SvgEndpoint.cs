namespace Modules.ContentCatalog.Features.SvgAssets;

internal sealed class SvgEndpoint : IEndpoint
{
    private sealed record DeleteSvgBody(string? Reason, string? MandatoryReason, string? HotfixReason);

    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/svgs", ListSvgs)
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/svg-assets", ListSvgs)
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/svgs/{keyId:guid}", async (
            Guid projectId, Guid environmentId, Guid containerId, Guid keyId, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetSvgDetailQuery(projectId, environmentId, containerId, keyId), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapPost("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/svgs", CreateSvg)
            .RequireAuthorization().DisableAntiforgery().WithTags("ContentCatalog");

        app.MapPost("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/svg-assets", CreateSvg)
            .RequireAuthorization().DisableAntiforgery().WithTags("ContentCatalog");

        app.MapPut("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/svgs/{keyId:guid}/base", ReplaceBaseSvg)
            .RequireAuthorization().DisableAntiforgery().WithTags("ContentCatalog");

        app.MapPut("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/svgs/{keyId:guid}/locales/{locale}", UpsertLocaleSvg)
            .RequireAuthorization().DisableAntiforgery().WithTags("ContentCatalog");

        app.MapDelete("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/svgs/{keyId:guid}", async (
            Guid projectId,
            Guid environmentId,
            Guid containerId,
            Guid keyId,
            string? reason,
            string? mandatoryReason,
            [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] DeleteSvgBody? body,
            ISender sender,
            CancellationToken ct) =>
        {
            var effectiveReason = SvgUploadPayloadReader.FirstNonEmpty(
                body?.MandatoryReason, body?.HotfixReason, body?.Reason, mandatoryReason, reason) ?? string.Empty;
            var result = await sender.Send(new SoftDeleteSvgCommand(projectId, environmentId, containerId, keyId, effectiveReason), ct);
            return result.Match(_ => Results.NoContent(), CustomResults.Problem);
        }).RequireAuthorization().WithTags("ContentCatalog");
    }

    private static async Task<IResult> ListSvgs(
        Guid projectId, Guid environmentId, Guid containerId, string? search, string? filter, ISender sender, CancellationToken ct) =>
        (await sender.Send(new ListSvgsQuery(projectId, environmentId, containerId, search, filter), ct))
            .Match(Results.Ok, CustomResults.Problem);

    private static async Task<IResult> CreateSvg(
        Guid projectId, Guid environmentId, Guid containerId, HttpRequest request, ICurrentUserContext currentUserContext, ISender sender, CancellationToken ct)
    {
        if (EndpointAuthorizationGuard.EnsurePermissionAndScope(
            currentUserContext, PermissionKey.SvgUpload, projectId, environmentId) is { } authFailure)
        {
            return authFailure;
        }

        var parsed = await SvgUploadPayloadReader.ReadAsync(request, "en-US.svg", ct);
        if (parsed.Error is not null)
        {
            return CustomResults.Problem(parsed.Error);
        }

        var result = await sender.Send(
            new CreateSvgCommand(
                projectId, environmentId, containerId,
                parsed.KeyPath ?? string.Empty,
                parsed.Title,
                parsed.SvgContent ?? string.Empty,
                parsed.FileName ?? "en-US.svg",
                parsed.ContentType,
                parsed.MandatoryReason),
            ct);

        return result.Match(
            dto => Results.Created($"/api/v1/projects/{projectId}/envs/{environmentId}/containers/{containerId}/svgs/{dto.Id}", dto),
            CustomResults.Problem);
    }

    private static async Task<IResult> ReplaceBaseSvg(
        Guid projectId, Guid environmentId, Guid containerId, Guid keyId, HttpRequest request, ICurrentUserContext currentUserContext, ISender sender, CancellationToken ct)
    {
        if (EndpointAuthorizationGuard.EnsurePermissionAndScope(
            currentUserContext, PermissionKey.SvgUpload, projectId, environmentId) is { } authFailure)
        {
            return authFailure;
        }

        var parsed = await SvgUploadPayloadReader.ReadAsync(request, "en-US.svg", ct);
        if (parsed.Error is not null)
        {
            return CustomResults.Problem(parsed.Error);
        }

        var result = await sender.Send(
            new ReplaceBaseSvgCommand(
                projectId, environmentId, containerId, keyId,
                parsed.Title, parsed.SvgContent, parsed.FileName, parsed.ContentType, parsed.MandatoryReason),
            ct);

        return result.Match(Results.Ok, CustomResults.Problem);
    }

    private static async Task<IResult> UpsertLocaleSvg(
        Guid projectId, Guid environmentId, Guid containerId, Guid keyId, string locale, HttpRequest request, ICurrentUserContext currentUserContext, ISender sender, CancellationToken ct)
    {
        if (EndpointAuthorizationGuard.EnsurePermissionAndScope(
            currentUserContext, PermissionKey.SvgUpload, projectId, environmentId) is { } authFailure)
        {
            return authFailure;
        }

        var parsed = await SvgUploadPayloadReader.ReadAsync(request, $"{locale}.svg", ct);
        if (parsed.Error is not null)
        {
            return CustomResults.Problem(parsed.Error);
        }

        var result = await sender.Send(
            new UpsertLocaleSvgCommand(
                projectId, environmentId, containerId, keyId, locale,
                parsed.SvgContent ?? string.Empty,
                parsed.FileName ?? $"{locale}.svg",
                parsed.ContentType,
                parsed.MandatoryReason),
            ct);

        return result.Match(Results.Ok, CustomResults.Problem);
    }
}
