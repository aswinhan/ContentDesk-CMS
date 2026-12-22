namespace Modules.ActivityAudit.Features.GetAuditEvents;

[RequirePermission(PermissionKey.AuditView)]
public sealed record GetAuditEventsQuery(
    string? Tab,
    Guid? ProjectId,
    Guid? EnvironmentId,
    string? EnvironmentName,
    string? ActorType,
    string? ActionType,
    string? Search,
    string? Cursor,
    int Limit = 20) : IQuery<AuditEventsKeysetPageDto>;

[RequirePermission(PermissionKey.AuditView)]
public sealed record GetAdminAuditEventsQuery(
    string? Tab,
    string? ProjectId,
    string? EnvironmentName,
    string? ActorType,
    string? Search,
    int Cursor = 0,
    int Limit = 8) : IQuery<AdminAuditOffsetPageDto>;

public sealed class GetAuditEventsValidator : AbstractValidator<GetAuditEventsQuery>
{
    public GetAuditEventsValidator()
    {
        RuleFor(query => query.Limit)
            .InclusiveBetween(1, 100);
    }
}

public sealed class GetAdminAuditEventsValidator : AbstractValidator<GetAdminAuditEventsQuery>
{
    public GetAdminAuditEventsValidator()
    {
        RuleFor(query => query.Cursor)
            .GreaterThanOrEqualTo(0);

        RuleFor(query => query.Limit)
            .InclusiveBetween(1, 100);
    }
}

internal sealed class GetAuditEventsHandler(IActivityAuditQueryService queryService)
    : IQueryHandler<GetAuditEventsQuery, AuditEventsKeysetPageDto>
{
    public async Task<Result<AuditEventsKeysetPageDto>> Handle(
        GetAuditEventsQuery query,
        CancellationToken cancellationToken)
    {
        if (!TryParseKeysetCursor(query.Cursor, out var occurredAtUtc, out var sequenceNumber))
        {
            return Result.Failure<AuditEventsKeysetPageDto>(
                Error.Validation("Audit.InvalidCursor", "The provided audit pagination cursor is invalid."));
        }

        var criteria = new AuditEventsQueryCriteria(
            query.Tab,
            query.ProjectId,
            query.EnvironmentId,
            query.EnvironmentName,
            query.ActorType,
            query.ActionType,
            query.Search,
            occurredAtUtc,
            sequenceNumber,
            0,
            query.Limit);

        var page = await queryService.GetKeysetPageAsync(criteria, cancellationToken);
        return Result.Success(page);
    }

    private static bool TryParseKeysetCursor(
        string? rawCursor,
        out DateTimeOffset? occurredAtUtc,
        out long? sequenceNumber)
    {
        occurredAtUtc = null;
        sequenceNumber = null;

        if (string.IsNullOrWhiteSpace(rawCursor))
        {
            return true;
        }

        var parts = rawCursor.Split('_', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length != 2 ||
            !long.TryParse(parts[0], NumberStyles.Integer, CultureInfo.InvariantCulture, out var ticks) ||
            !long.TryParse(parts[1], NumberStyles.Integer, CultureInfo.InvariantCulture, out var seq))
        {
            return false;
        }

        occurredAtUtc = new DateTimeOffset(ticks, TimeSpan.Zero);
        sequenceNumber = seq;
        return true;
    }
}

internal sealed class GetAdminAuditEventsHandler(IActivityAuditQueryService queryService)
    : IQueryHandler<GetAdminAuditEventsQuery, AdminAuditOffsetPageDto>
{
    public async Task<Result<AdminAuditOffsetPageDto>> Handle(
        GetAdminAuditEventsQuery query,
        CancellationToken cancellationToken)
    {
        Guid? parsedProjectId = null;
        if (!string.IsNullOrWhiteSpace(query.ProjectId) &&
            !string.Equals(query.ProjectId, "all", StringComparison.OrdinalIgnoreCase) &&
            Guid.TryParse(query.ProjectId, out var guidProjectId))
        {
            parsedProjectId = guidProjectId;
        }

        var criteria = new AuditEventsQueryCriteria(
            query.Tab,
            parsedProjectId,
            null,
            string.Equals(query.EnvironmentName, "all", StringComparison.OrdinalIgnoreCase) ? null : query.EnvironmentName,
            string.Equals(query.ActorType, "all", StringComparison.OrdinalIgnoreCase) ? null : query.ActorType,
            null,
            query.Search,
            null,
            null,
            query.Cursor,
            query.Limit);

        var page = await queryService.GetAdminOffsetPageAsync(criteria, cancellationToken);
        return Result.Success(page);
    }
}