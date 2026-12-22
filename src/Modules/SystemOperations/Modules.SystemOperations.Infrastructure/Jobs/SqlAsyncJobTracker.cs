namespace Modules.SystemOperations.Infrastructure.Jobs;

internal sealed partial class SqlAsyncJobTracker(
    IServiceScopeFactory serviceScopeFactory,
    TimeProvider timeProvider,
    IHttpContextAccessor? httpContextAccessor = null) : IAsyncJobTracker
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public Task<string> CreateQueuedAsync(
        string jobId,
        string title,
        string initialStage,
        IReadOnlyList<string>? invalidateKeys = null,
        CancellationToken cancellationToken = default)
    {
        var requestedBy = ResolveCurrentUserId();
        var jobType = InferJobType(jobId);

        return CreateJobAsync(
            new AsyncJobCreateRequest(
                jobId,
                jobType.ToString(),
                title,
                initialStage,
                requestedBy,
                null,
                null,
                invalidateKeys),
            cancellationToken);
    }

    public async Task<string> CreateJobAsync(
        AsyncJobCreateRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var normalizedId = string.IsNullOrWhiteSpace(request.JobId) ? $"job-{Guid.NewGuid():N}" : request.JobId.Trim();
        var jobGuid = ResolveJobGuid(normalizedId);
        var jobType = ParseJobType(request.JobType, normalizedId);
        var requestedBy = request.RequestedByUserId == Guid.Empty ? ResolveCurrentUserId() : request.RequestedByUserId;
        var payloadJson = JsonSerializer.Serialize(
            new JobPayloadSummary(normalizedId, request.Title, request.InvalidateKeys?.ToArray() ?? []),
            JsonOptions);

        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();

        var existing = await dbContext.BackgroundJobs
            .FirstOrDefaultAsync(job => job.Id == jobGuid, cancellationToken);

        if (existing is null)
        {
            var entity = BackgroundJob.CreateQueued(
                jobGuid,
                jobType,
                request.ProjectId,
                request.EnvironmentId,
                request.InitialStage,
                payloadJson,
                requestedBy,
                timeProvider.GetUtcNow());

            dbContext.BackgroundJobs.Add(entity);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return normalizedId;
    }

    public async Task UpdateProgressAsync(
        string jobId,
        int progress,
        string stage,
        AsyncJobState state = AsyncJobState.Running,
        CancellationToken cancellationToken = default)
    {
        var jobGuid = ResolveJobGuid(jobId);
        var mappedStatus = MapToEntityStatus(state);
        var utcNow = timeProvider.GetUtcNow();

        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();

        var entity = await dbContext.BackgroundJobs.FirstOrDefaultAsync(job => job.Id == jobGuid, cancellationToken);
        if (entity is null)
        {
            var payloadJson = JsonSerializer.Serialize(new JobPayloadSummary(jobId, "Background Job", []), JsonOptions);
            entity = BackgroundJob.CreateQueued(
                jobGuid, InferJobType(jobId), null, null, stage, payloadJson, ResolveCurrentUserId(), utcNow);
            entity.UpdateProgress(progress, stage, mappedStatus, utcNow);
            dbContext.BackgroundJobs.Add(entity);
        }
        else
        {
            entity.UpdateProgress(progress, stage, mappedStatus, utcNow);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task MarkCompletedAsync(
        string jobId,
        string stage,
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
            entity.MarkCompleted(stage, utcNow);
            dbContext.BackgroundJobs.Add(entity);
        }
        else
        {
            entity.MarkCompleted(stage, utcNow);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}