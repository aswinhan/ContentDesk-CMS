namespace Modules.ActivityAudit.Infrastructure.Services;

internal sealed partial class ActivityAuditQueryService(
    ActivityAuditDbContext dbContext,
    ICurrentUserContext currentUserContext,
    TimeProvider timeProvider) : IActivityAuditQueryService
{
    public async Task<AuditEventsKeysetPageDto> GetKeysetPageAsync(
        AuditEventsQueryCriteria criteria,
        CancellationToken cancellationToken = default)
    {
        var baseScopedQuery = dbContext.AuditLogEntries.AsNoTracking();
        var filteredQuery = ApplyFilters(baseScopedQuery, criteria);

        var totalScopedCount = await filteredQuery.CountAsync(cancellationToken);
        var kpis = await ComputeKpisAsync(baseScopedQuery, cancellationToken);

        if (criteria.CursorOccurredAtUtc.HasValue && criteria.CursorSequenceNumber.HasValue)
        {
            var cursorAt = criteria.CursorOccurredAtUtc.Value;
            var cursorSeq = criteria.CursorSequenceNumber.Value;

            filteredQuery = filteredQuery.Where(entry =>
                entry.OccurredAtUtc < cursorAt ||
                (entry.OccurredAtUtc == cursorAt && entry.SequenceNumber < cursorSeq));
        }

        var rows = await filteredQuery
            .OrderByDescending(entry => entry.OccurredAtUtc)
            .ThenByDescending(entry => entry.SequenceNumber)
            .Take(criteria.Limit + 1)
            .ToListAsync(cancellationToken);

        var hasMore = rows.Count > criteria.Limit;
        var pageRows = hasMore ? rows.Take(criteria.Limit).ToList() : rows;
        var lastRow = pageRows.LastOrDefault();
        var nextCursor = hasMore && lastRow is not null
            ? $"{lastRow.OccurredAtUtc.ToUniversalTime().Ticks}_{lastRow.SequenceNumber}"
            : null;

        var items = pageRows.Select(MapEventDto).ToArray();
        var scopeLabel = currentUserContext.IsAdmin
            ? "All Projects & Environments (Admin)"
            : $"Scoped ({currentUserContext.AccessibleProjectIds.Count} projects)";

        return new AuditEventsKeysetPageDto(
            items,
            nextCursor,
            hasMore,
            totalScopedCount,
            scopeLabel,
            currentUserContext.IsAdmin,
            "verified",
            kpis);
    }

    public async Task<AdminAuditOffsetPageDto> GetAdminOffsetPageAsync(
        AuditEventsQueryCriteria criteria,
        CancellationToken cancellationToken = default)
    {
        var baseScopedQuery = dbContext.AuditLogEntries.AsNoTracking();
        var filteredQuery = ApplyFilters(baseScopedQuery, criteria);

        var totalScopedCount = await filteredQuery.CountAsync(cancellationToken);
        var kpis = await ComputeKpisAsync(baseScopedQuery, cancellationToken);

        var rows = await filteredQuery
            .OrderByDescending(entry => entry.OccurredAtUtc)
            .ThenByDescending(entry => entry.SequenceNumber)
            .Skip(criteria.OffsetCursor)
            .Take(criteria.Limit)
            .ToListAsync(cancellationToken);

        int? nextCursor = criteria.OffsetCursor + criteria.Limit < totalScopedCount
            ? criteria.OffsetCursor + criteria.Limit
            : null;

        var scopeLabel = currentUserContext.IsAdmin
            ? "All Projects & Environments (Admin)"
            : $"Scoped ({currentUserContext.AccessibleProjectIds.Count} projects)";

        return new AdminAuditOffsetPageDto(
            rows.Select(MapEventDto).ToArray(),
            nextCursor,
            totalScopedCount,
            scopeLabel,
            currentUserContext.IsAdmin,
            "verified",
            kpis);
    }
}