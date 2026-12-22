namespace Modules.ContentCatalog.Features.ExcelImport;

internal sealed class ExcelEndpoint : IEndpoint
{
    private const long MaxExcelUploadBytes = 25L * 1024 * 1024;

    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/excel/sample-template", async (
            Guid projectId, Guid environmentId, Guid containerId, bool? includeTargets, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(
                new DownloadExcelSampleQuery(projectId, environmentId, containerId, includeTargets ?? false), ct);

            return result.Match(
                file => Results.File(
                    file.Content,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    file.FileName),
                CustomResults.Problem);
        }).RequireAuthorization().WithTags("ContentCatalog");

        app.MapPost("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/excel/analyze", async (
            Guid projectId, Guid environmentId, Guid containerId, HttpRequest request, ICurrentUserContext currentUserContext, ISender sender, CancellationToken ct) =>
        {
            if (EndpointAuthorizationGuard.EnsurePermissionAndScope(
                currentUserContext, PermissionKey.ExcelImport, projectId, environmentId) is { } authFailure)
            {
                return authFailure;
            }

            if (!request.HasFormContentType)
            {
                return CustomResults.Problem(Error.Validation("Excel.MultipartRequired", "Upload spreadsheet as multipart/form-data."));
            }

            var form = await request.ReadFormAsync(ct);
            var file = form.Files.GetFile("file") ?? (form.Files.Count > 0 ? form.Files[0] : null);
            if (file is null || file.Length == 0)
            {
                return CustomResults.Problem(Error.Validation("Excel.FileRequired", "A non-empty .xlsx or .csv file is required."));
            }

            if (file.Length > MaxExcelUploadBytes)
            {
                return CustomResults.Problem(Error.Validation("Excel.FileTooLarge", "Spreadsheet exceeds the 25 MB maximum upload limit."));
            }

            await using var stream = file.OpenReadStream();
            var result = await sender.Send(
                new AnalyzeExcelUploadCommand(projectId, environmentId, containerId, file.FileName, stream, file.Length), ct);

            return result.Match(Results.Ok, CustomResults.Problem);
        }).RequireAuthorization().DisableAntiforgery().RequireRateLimiting(RateLimitPolicyNames.HeavyOpsPolicy).WithTags("ContentCatalog");

        app.MapGet("/excel/batches/{batchId:guid}/conflicts", async (
            Guid batchId, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetExcelBatchConflictsQuery(batchId), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("ContentCatalog");

        app.MapPost("/excel/batches/{batchId:guid}/commit", async (
            Guid batchId, CommitExcelBatchRequest request, ISender sender, CancellationToken ct) =>
        {
            var reason = string.IsNullOrWhiteSpace(request.MandatoryReason)
                ? request.HotfixReason
                : request.MandatoryReason;

            var result = await sender.Send(
                new CommitExcelBatchCommand(
                    batchId,
                    request.Resolutions ?? [],
                    request.AiAutoTranslate,
                    request.SelectedLocales ?? [],
                    reason),
                ct);

            return result.Match(Results.Ok, CustomResults.Problem);
        }).RequireAuthorization().WithTags("ContentCatalog");
    }
}
