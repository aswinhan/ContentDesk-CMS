namespace Modules.ActivityAudit.Infrastructure.Services;

internal sealed partial class ActivityAuditQueryService
{
    public async Task<Result<AuditEventDto>> GetEventByIdAsync(
        Guid eventId,
        CancellationToken cancellationToken = default)
    {
        var scopedEntry = await dbContext.AuditLogEntries
            .AsNoTracking()
            .FirstOrDefaultAsync(entry => entry.EventId == eventId, cancellationToken);

        if (scopedEntry is not null)
        {
            return Result.Success(MapEventDto(scopedEntry));
        }

        var existsUnscoped = await dbContext.AuditLogEntries
            .IgnoreQueryFilters()
            .AsNoTracking()
            .AnyAsync(entry => entry.EventId == eventId, cancellationToken);

        if (existsUnscoped)
        {
            return Result.Failure<AuditEventDto>(
                Error.Forbidden("Audit.ScopeForbidden", "Audit event is outside your RBAC project/environment scope."));
        }

        return Result.Failure<AuditEventDto>(
            Error.NotFound("Audit.NotFound", $"Audit event '{eventId}' was not found."));
    }

    public async Task<AuditChainVerificationDto> VerifyChainAsync(
        CancellationToken cancellationToken = default)
    {
        var allEntries = await dbContext.AuditLogEntries
            .IgnoreQueryFilters()
            .AsNoTracking()
            .OrderBy(entry => entry.SequenceNumber)
            .ToListAsync(cancellationToken);

        var expectedPreviousHash = AuditHashChainCalculator.GenesisHash;
        long? firstTamperedSequence = null;
        var checkedCount = 0;

        foreach (var entry in allEntries)
        {
            checkedCount++;
            var expectedCurrentHash = entry.ComputeExpectedHash();
            if (!string.Equals(entry.PreviousHash, expectedPreviousHash, StringComparison.Ordinal) ||
                !string.Equals(entry.CurrentHash, expectedCurrentHash, StringComparison.Ordinal))
            {
                firstTamperedSequence = entry.SequenceNumber;
                break;
            }

            expectedPreviousHash = entry.CurrentHash;
        }

        var isValid = firstTamperedSequence is null;
        var verifiedAt = timeProvider.GetUtcNow().ToUniversalTime().ToString("yyyy-MM-dd HH:mm:ss 'UTC'", CultureInfo.InvariantCulture);

        return new AuditChainVerificationDto(
            isValid,
            checkedCount,
            firstTamperedSequence,
            isValid,
            expectedPreviousHash,
            verifiedAt);
    }
}