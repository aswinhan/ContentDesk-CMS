namespace Modules.ActivityAudit.Infrastructure.Services;

internal sealed class AuditAppendLock
{
    public SemaphoreSlim Gate { get; } = new(1, 1);
}

internal sealed class ActivityAuditPublicApiService(
    ActivityAuditDbContext dbContext,
    AuditAppendLock appendLock,
    TimeProvider timeProvider) : IActivityAuditPublicApi
{
    public async Task<AuditAppendResult> AppendAsync(
        AuditEntryRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        await appendLock.Gate.WaitAsync(cancellationToken);
        try
        {
            var isRelational = dbContext.Database.IsRelational();
            await using var transaction = isRelational
                ? await dbContext.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken)
                : null;

            if (isRelational && dbContext.Database.IsSqlServer())
            {
                await dbContext.Database.ExecuteSqlRawAsync(
                    "EXEC sp_getapplock @Resource = N'contentdesk_audit_chain_append', @LockMode = N'Exclusive', @LockOwner = N'Transaction', @LockTimeout = 10000;",
                    cancellationToken);
            }

            var previousHash = await dbContext.AuditLogEntries
                .IgnoreQueryFilters()
                .AsNoTracking()
                .OrderByDescending(entry => entry.SequenceNumber)
                .Select(entry => entry.CurrentHash)
                .FirstOrDefaultAsync(cancellationToken)
                ?? AuditHashChainCalculator.GenesisHash;

            var redactedDiff = AuditHashChainCalculator.BuildAndRedactDiff(
                request.TargetKey,
                request.BeforeValue,
                request.AfterValue,
                request.BeforeAfterDiff);

            var occurredAtUtc = timeProvider.GetUtcNow().ToUniversalTime();
            var eventId = Guid.NewGuid();
            var correlationId = string.IsNullOrWhiteSpace(request.CorrelationId)
                ? eventId.ToString("N")
                : request.CorrelationId;

            var entry = AuditLogEntry.Create(
                eventId,
                occurredAtUtc,
                request.ActorUserId,
                request.ActorEmail,
                request.ActorName ?? request.ActorEmail,
                (AuditActorRoleType)(int)request.ActorType,
                request.ProjectId,
                request.ProjectName,
                request.EnvironmentId,
                request.EnvironmentName,
                request.ContainerId,
                request.ActionType,
                request.TargetKey ?? string.Empty,
                correlationId,
                request.MandatoryReason,
                redactedDiff,
                previousHash);

            dbContext.AuditLogEntries.Add(entry);
            await dbContext.SaveChangesAsync(cancellationToken);

            entry.SealHash(entry.SequenceNumber);

            await dbContext.AuditLogEntries
                .IgnoreQueryFilters()
                .Where(row => row.SequenceNumber == entry.SequenceNumber)
                .ExecuteUpdateAsync(
                    setters => setters.SetProperty(row => row.CurrentHash, entry.CurrentHash),
                    cancellationToken);

            if (transaction is not null)
            {
                await transaction.CommitAsync(cancellationToken);
            }

            return new AuditAppendResult(entry.EventId, entry.SequenceNumber, entry.CurrentHash);
        }
        finally
        {
            appendLock.Gate.Release();
        }
    }

    public async Task<IReadOnlyList<AuditRecentEventDto>> GetRecentScopedAsync(
        int take = 5,
        CancellationToken cancellationToken = default)
    {
        var boundedTake = Math.Clamp(take, 1, 20);
        var entries = await dbContext.AuditLogEntries
            .AsNoTracking()
            .OrderByDescending(entry => entry.OccurredAtUtc)
            .ThenByDescending(entry => entry.SequenceNumber)
            .Take(boundedTake)
            .ToListAsync(cancellationToken);

        return entries.Select(MapRecentDto).ToArray();
    }

    private static AuditRecentEventDto MapRecentDto(AuditLogEntry entry)
    {
        var (beforeValue, afterValue) = ExtractBeforeAfter(entry.BeforeAfterDiff);
        return new AuditRecentEventDto(
            entry.EventId,
            entry.SequenceNumber,
            entry.OccurredAtUtc,
            entry.ActorName,
            entry.ActorEmail,
            (AuditActorType)(int)entry.ActorType,
            entry.ProjectId,
            entry.ProjectName,
            entry.EnvironmentId,
            entry.EnvironmentName,
            entry.ActionType,
            entry.TargetKey,
            beforeValue,
            afterValue,
            entry.CurrentHash,
            entry.MandatoryReason);
    }

    internal static (string Before, string After) ExtractBeforeAfter(string diffJson)
    {
        try
        {
            var node = JsonNode.Parse(diffJson) as JsonObject;
            var before = node?["before"]?.ToString() ?? string.Empty;
            var after = node?["after"]?.ToString() ?? string.Empty;
            return (before, after);
        }
        catch
        {
            return (string.Empty, string.Empty);
        }
    }
}