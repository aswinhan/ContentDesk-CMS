namespace Modules.ContentCatalog.Features.StaticText;

internal sealed class StaticTextCommandEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-texts", async (
            Guid projectId, Guid environmentId, Guid containerId, SaveStaticTextRequest request, ISender sender, CancellationToken ct) =>
        {
            var reason = FirstNonEmpty(request.MandatoryReason, request.HotfixReason);
            var result = await sender.Send(
                new CreateStaticTextCommand(
                    projectId, environmentId, containerId,
                    request.KeyPath ?? string.Empty,
                    request.EnUsValue ?? string.Empty,
                    request.TranslatorNotes,
                    request.FormatMode ?? "plain",
                    request.MaxLength,
                    request.Translations,
                    request.SendToLqa,
                    reason),
                ct);

            return result.Match(
                dto => Results.Created($"/api/v1/projects/{projectId}/envs/{environmentId}/containers/{containerId}/static-texts/{dto.Key.Id}", dto),
                CustomResults.Problem);
        }).RequireAuthorization().WithTags("ContentCatalog");

        app.MapPut("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-texts/{keyId:guid}", async (
            Guid projectId, Guid environmentId, Guid containerId, Guid keyId, SaveStaticTextRequest request, ISender sender, CancellationToken ct) =>
        {
            var reason = FirstNonEmpty(request.MandatoryReason, request.HotfixReason);
            var result = await sender.Send(
                new UpdateStaticTextCommand(
                    projectId, environmentId, containerId, keyId,
                    request.KeyPath ?? string.Empty,
                    request.EnUsValue ?? string.Empty,
                    request.TranslatorNotes,
                    request.FormatMode ?? "plain",
                    request.MaxLength,
                    request.Translations,
                    request.SendToLqa,
                    reason),
                ct);

            return result.Match(Results.Ok, CustomResults.Problem);
        }).RequireAuthorization().WithTags("ContentCatalog");

        app.MapDelete("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-texts/{keyId:guid}", async (
            Guid projectId,
            Guid environmentId,
            Guid containerId,
            Guid keyId,
            string? reason,
            string? mandatoryReason,
            [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] SoftDeleteStaticTextRequest? body,
            ISender sender,
            CancellationToken ct) =>
        {
            var effectiveReason = FirstNonEmpty(body?.MandatoryReason, body?.HotfixReason, body?.Reason, mandatoryReason, reason) ?? string.Empty;
            var result = await sender.Send(
                new SoftDeleteStaticTextCommand(projectId, environmentId, containerId, keyId, effectiveReason), ct);

            return result.Match(_ => Results.NoContent(), CustomResults.Problem);
        }).RequireAuthorization().WithTags("ContentCatalog");

        app.MapPost("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/static-text/soft-delete", async (
            Guid projectId, Guid environmentId, Guid containerId, SoftDeleteBatchRequest request, ISender sender, CancellationToken ct) =>
        {
            var effectiveReason = FirstNonEmpty(request.HotfixReason, request.Reason) ?? string.Empty;
            var result = await sender.Send(
                new SoftDeleteBatchCommand(projectId, environmentId, containerId, request.KeyIds ?? [], effectiveReason), ct);

            return result.Match(Results.Ok, CustomResults.Problem);
        }).RequireAuthorization().WithTags("ContentCatalog");
    }

    private static string? FirstNonEmpty(params string?[] candidates) =>
        candidates.FirstOrDefault(value => !string.IsNullOrWhiteSpace(value))?.Trim();
}
