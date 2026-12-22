namespace Modules.SystemOperations.Features.Backups;

internal sealed class RestoreBackupEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("/admin/backups/restore", async (
            HttpRequest httpRequest,
            ICurrentUserContext currentUserContext,
            ISender sender,
            CancellationToken ct) =>
        {
            if (EndpointAuthorizationGuard.EnsureAdmin(
                currentUserContext,
                "SysOps.AdminOnly",
                "Database restore is restricted to Administrators.") is { } authFailure)
            {
                return authFailure;
            }

            if (httpRequest.HasFormContentType)
            {
                var form = await httpRequest.ReadFormAsync(ct);
                var file = form.Files.GetFile("file") ?? (form.Files.Count > 0 ? form.Files[0] : null);
                var reason = form["mandatoryReason"].FirstOrDefault()
                    ?? form["reason"].FirstOrDefault()
                    ?? string.Empty;
                var confirmText = form["confirmText"].FirstOrDefault();
                var sourceFile = form["sourceFileName"].FirstOrDefault() ?? form["fileName"].FirstOrDefault();
                Guid? backupId = Guid.TryParse(form["backupId"].FirstOrDefault(), out var parsedId) ? parsedId : null;

                await using var stream = file?.OpenReadStream();
                var formResult = await sender.Send(
                    new RestoreDatabaseCommand(
                        backupId,
                        sourceFile,
                        file?.FileName,
                        stream,
                        file?.Length,
                        reason,
                        confirmText),
                    ct);

                return formResult.Match(
                    dto => Results.Created($"/api/v1/admin/backups/{dto.Restore.Id:D}", dto),
                    CustomResults.Problem);
            }

            RestoreDatabaseRequest? jsonRequest;
            try
            {
                jsonRequest = await httpRequest.ReadFromJsonAsync<RestoreDatabaseRequest>(ct);
            }
            catch (System.Text.Json.JsonException)
            {
                return CustomResults.Problem(
                    Error.Validation("SysOps.InvalidPayload", "Invalid JSON payload for database restore."));
            }

            if (jsonRequest is null)
            {
                return CustomResults.Problem(
                    Error.Validation("SysOps.InvalidPayload", "Restore request body is required."));
            }

            var effectiveReason = !string.IsNullOrWhiteSpace(jsonRequest.MandatoryReason)
                ? jsonRequest.MandatoryReason
                : jsonRequest.Reason ?? string.Empty;
            var effectiveFile = !string.IsNullOrWhiteSpace(jsonRequest.SourceFileName)
                ? jsonRequest.SourceFileName
                : jsonRequest.FileName;

            var result = await sender.Send(
                new RestoreDatabaseCommand(
                    jsonRequest.BackupId,
                    effectiveFile,
                    null,
                    null,
                    null,
                    effectiveReason,
                    jsonRequest.ConfirmText),
                ct);

            return result.Match(
                dto => Results.Created($"/api/v1/admin/backups/{dto.Restore.Id:D}", dto),
                CustomResults.Problem);
        })
        .RequireAuthorization()
        .DisableAntiforgery()
        .WithTags("SystemOperations");
    }
}