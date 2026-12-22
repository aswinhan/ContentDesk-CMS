namespace Modules.SystemOperations.Infrastructure.Jobs;

internal sealed partial class SqlAsyncJobTracker
{
    public async Task MarkFailedAsync(
        string jobId,
        string stage,
        string errorMessage,
        CancellationToken cancellationToken = default)
    {
        var jobGuid = ResolveJobGuid(jobId);
        var utcNow = timeProvider.GetUtcNow();

        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();

        var entity = await dbContext.BackgroundJobs.FirstOrDefaultAsync(job => job.Id == jobGuid, cancellationToken);
        if (entity is null)
        {
            var payloadJson = JsonSerializer.Serialize(new JobPayloadSummary(jobId, "Background Job", []), JsonOptions);
            entity = BackgroundJob.CreateQueued(
                jobGuid, InferJobType(jobId), null, null, stage, payloadJson, ResolveCurrentUserId(), utcNow);
            entity.MarkFailed(stage, errorMessage, utcNow);
            dbContext.BackgroundJobs.Add(entity);
        }
        else
        {
            entity.MarkFailed(stage, errorMessage, utcNow);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<AsyncJobStatusDto?> GetStatusAsync(
        string jobId,
        CancellationToken cancellationToken = default)
    {
        var access = await GetStatusWithOwnerAsync(jobId, cancellationToken);
        return access?.Status;
    }

    public async Task<AsyncJobAccessRecord?> GetStatusWithOwnerAsync(
        string jobId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(jobId))
        {
            return null;
        }

        var jobGuid = ResolveJobGuid(jobId.Trim());

        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();

        var entity = await dbContext.BackgroundJobs
            .AsNoTracking()
            .FirstOrDefaultAsync(job => job.Id == jobGuid, cancellationToken);

        return entity is null
            ? null
            : new AsyncJobAccessRecord(MapDto(entity), entity.RequestedByUserId);
    }

    public async Task<IReadOnlyList<AsyncJobStatusDto>> GetRecentAsync(
        Guid? requestedByUserId,
        int take = 20,
        CancellationToken cancellationToken = default)
    {
        var boundedTake = Math.Clamp(take, 1, 50);

        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();

        var query = dbContext.BackgroundJobs.AsNoTracking();
        if (requestedByUserId.HasValue)
        {
            query = query.Where(job => job.RequestedByUserId == requestedByUserId.Value);
        }

        var entities = await query
            .OrderByDescending(job => job.CreatedAtUtc)
            .Take(boundedTake)
            .ToListAsync(cancellationToken);

        return entities.Select(MapDto).ToArray();
    }
}