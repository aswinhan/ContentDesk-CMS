namespace Modules.ActivityAudit.Features.GetAuditEvents;

internal sealed class GetAuditEventsEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/audit/events", async (
            ISender sender,
            string? tab,
            Guid? projectId,
            Guid? environmentId,
            string? environmentName,
            string? actorType,
            string? actionType,
            string? search,
            string? cursor,
            int? limit,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(
                new GetAuditEventsQuery(
                    tab,
                    projectId,
                    environmentId,
                    environmentName,
                    actorType,
                    actionType,
                    search,
                    cursor,
                    limit ?? 20),
                cancellationToken);

            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("ActivityAudit");

        app.MapGet("/admin/audit", async (
            ISender sender,
            string? tab,
            string? projectId,
            string? environmentName,
            string? actorType,
            string? search,
            int? cursor,
            int? limit,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(
                new GetAdminAuditEventsQuery(
                    tab,
                    projectId,
                    environmentName,
                    actorType,
                    search,
                    cursor ?? 0,
                    limit ?? 8),
                cancellationToken);

            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("ActivityAudit");
    }
}