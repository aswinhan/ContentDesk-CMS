namespace Modules.ActivityAudit.Features.GetAuditEventById;

[RequirePermission(PermissionKey.AuditView)]
public sealed record GetAuditEventByIdQuery(Guid EventId) : IQuery<AuditEventDto>;

public sealed class GetAuditEventByIdValidator : AbstractValidator<GetAuditEventByIdQuery>
{
    public GetAuditEventByIdValidator()
    {
        RuleFor(query => query.EventId).NotEmpty();
    }
}

internal sealed class GetAuditEventByIdHandler(IActivityAuditQueryService queryService)
    : IQueryHandler<GetAuditEventByIdQuery, AuditEventDto>
{
    public Task<Result<AuditEventDto>> Handle(
        GetAuditEventByIdQuery query,
        CancellationToken cancellationToken) =>
        queryService.GetEventByIdAsync(query.EventId, cancellationToken);
}

internal sealed class GetAuditEventByIdEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/audit/events/{eventId:guid}", async (
            Guid eventId,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(new GetAuditEventByIdQuery(eventId), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("ActivityAudit");
    }
}