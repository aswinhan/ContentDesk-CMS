namespace Modules.ContentCatalog.Features.StaticText;

internal sealed class StaticTextQueryEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}", async (
            Guid projectId, Guid environmentId, Guid containerId, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetContainerWorkspaceQuery(projectId, environmentId, containerId), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-texts", ListStaticTexts)
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-text", ListStaticTexts)
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-texts/check-key", async (
            Guid projectId, Guid environmentId, Guid containerId, string? keyPath, ISender sender, CancellationToken ct) =>
            (await sender.Send(new CheckStaticTextKeyQuery(projectId, environmentId, containerId, keyPath ?? string.Empty), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-texts/{keyId:guid}", async (
            Guid projectId, Guid environmentId, Guid containerId, Guid keyId, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetStaticTextDetailQuery(projectId, environmentId, containerId, keyId), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-texts/{keyId:guid}/history", async (
            Guid projectId, Guid environmentId, Guid containerId, Guid keyId, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetStaticTextHistoryQuery(projectId, environmentId, containerId, keyId), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("ContentCatalog");
    }

    private static async Task<IResult> ListStaticTexts(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string? search,
        string? status,
        string? locale,
        string? cursor,
        int? limit,
        ISender sender,
        CancellationToken ct) =>
        (await sender.Send(
            new ListStaticTextsQuery(projectId, environmentId, containerId, search, status, locale, cursor, limit ?? 50), ct))
            .Match(Results.Ok, CustomResults.Problem);
}
