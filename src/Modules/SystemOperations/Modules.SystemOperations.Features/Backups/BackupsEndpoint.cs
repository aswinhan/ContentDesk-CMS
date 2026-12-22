namespace Modules.SystemOperations.Features.Backups;

internal sealed class BackupsEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/admin/backups", async (string? type, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetBackupsDashboardQuery(type), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization()
            .WithTags("SystemOperations");

        static async Task<IResult> HandleCreateManualAsync(
            CreateManualBackupRequest request,
            ISender sender,
            CancellationToken ct)
        {
            var notes = string.IsNullOrWhiteSpace(request.Notes) ? request.NotesOrReason : request.Notes;
            var useCompression = request.Compression ?? request.UseCompression ?? true;
            var result = await sender.Send(
                new CreateManualBackupCommand(request.Directory, request.FileName, notes, useCompression),
                ct);

            return result.Match(
                dto => Results.Created($"/api/v1/admin/backups/{dto.Backup.Id:D}", dto),
                CustomResults.Problem);
        }

        app.MapPost("/admin/backups/create", HandleCreateManualAsync)
            .RequireAuthorization()
            .WithTags("SystemOperations");

        app.MapPost("/admin/backups/manual", HandleCreateManualAsync)
            .RequireAuthorization()
            .WithTags("SystemOperations");

        app.MapPut("/admin/backups/schedule", async (
            UpdateBackupScheduleRequest request,
            ISender sender,
            CancellationToken ct) =>
            (await sender.Send(new UpdateBackupScheduleCommand(request), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization()
            .WithTags("SystemOperations");

        app.MapPost("/admin/backups/run-scheduled", async (ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new RunScheduledBackupNowCommand(), ct);
            return result.Match(
                dto => Results.Created($"/api/v1/admin/backups/{dto.Backup.Id:D}", dto),
                CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("SystemOperations");

        app.MapGet("/admin/backups/{id:guid}/download", async (
            Guid id,
            HttpContext httpContext,
            ISender sender,
            CancellationToken ct) =>
        {
            var result = await sender.Send(new DownloadBackupQuery(id), ct);
            if (result.IsFailure)
            {
                return CustomResults.Problem(result.Error);
            }

            httpContext.Response.Headers.XContentTypeOptions = "nosniff";
            return Results.File(
                result.Value.FilePath,
                "application/octet-stream",
                result.Value.FileName);
        })
        .RequireAuthorization()
        .WithTags("SystemOperations");

        app.MapDelete("/admin/backups/{id:guid}", async (
            Guid id,
            ISender sender,
            CancellationToken ct) =>
            (await sender.Send(new DeleteBackupCommand(id), ct)).Match(_ => Results.NoContent(), CustomResults.Problem))
            .RequireAuthorization()
            .WithTags("SystemOperations");
    }
}