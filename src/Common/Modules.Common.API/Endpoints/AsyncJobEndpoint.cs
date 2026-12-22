namespace Modules.Common.API.Endpoints;

internal sealed class AsyncJobEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/jobs/{jobId}", async (
            string jobId,
            IAsyncJobTracker tracker,
            ICurrentUserContext currentUserContext,
            CancellationToken ct) =>
        {
            var record = await tracker.GetStatusWithOwnerAsync(jobId, ct);
            if (record is null)
            {
                return Results.CustomResults.Problem(
                    Error.NotFound("Jobs.NotFound", $"Async job '{jobId}' was not found."));
            }

            if (!currentUserContext.IsAdmin &&
                (!currentUserContext.UserId.HasValue || record.RequestedByUserId != currentUserContext.UserId.Value))
            {
                return Results.CustomResults.Problem(
                    Error.Forbidden("Jobs.Forbidden", "You do not have permission to view this background job."));
            }

            return Microsoft.AspNetCore.Http.Results.Ok(record.Status);
        })
        .RequireAuthorization()
        .WithTags("SystemOperations");

        app.MapGet("/jobs", async (
            int? take,
            IAsyncJobTracker tracker,
            ICurrentUserContext currentUserContext,
            CancellationToken ct) =>
        {
            if (!currentUserContext.IsAuthenticated)
            {
                return Results.CustomResults.Problem(
                    Error.Unauthorized("Auth.Unauthorized", "Authentication is required."));
            }

            Guid? filterUserId = currentUserContext.IsAdmin ? null : currentUserContext.UserId;
            if (!currentUserContext.IsAdmin && !filterUserId.HasValue)
            {
                return Results.CustomResults.Problem(
                    Error.Forbidden("Jobs.Forbidden", "Unable to resolve user identity for jobs."));
            }

            var jobs = await tracker.GetRecentAsync(filterUserId, take ?? 20, ct);
            return Microsoft.AspNetCore.Http.Results.Ok(jobs);
        })
        .RequireAuthorization()
        .WithTags("SystemOperations");
    }
}
