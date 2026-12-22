namespace Modules.Common.Infrastructure.Jobs;

internal sealed class InMemoryAsyncJobTracker(TimeProvider timeProvider) : IAsyncJobTracker
{
    private readonly ConcurrentDictionary<string, JobEntry> _jobs = new(StringComparer.Ordinal);

    public Task<string> CreateQueuedAsync(
        string jobId,
        string title,
        string initialStage,
        IReadOnlyList<string>? invalidateKeys = null,
        CancellationToken cancellationToken = default)
    {
        return CreateJobAsync(
            new AsyncJobCreateRequest(
                jobId,
                "BatchAi",
                title,
                initialStage,
                Guid.Empty,
                null,
                null,
                invalidateKeys),
            cancellationToken);
    }

    public Task<string> CreateJobAsync(
        AsyncJobCreateRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var normalizedId = string.IsNullOrWhiteSpace(request.JobId) ? $"job-{Guid.NewGuid():N}" : request.JobId;
        var entry = new JobEntry(
            normalizedId,
            request.Title,
            request.InitialStage,
            0,
            AsyncJobState.Queued,
            null,
            request.InvalidateKeys?.ToArray() ?? [],
            request.RequestedByUserId,
            timeProvider.GetUtcNow());

        _jobs[normalizedId] = entry;
        return Task.FromResult(normalizedId);
    }

    public Task UpdateProgressAsync(
        string jobId,
        int progress,
        string stage,
        AsyncJobState state = AsyncJobState.Running,
        CancellationToken cancellationToken = default)
    {
        _jobs.AddOrUpdate(
            jobId,
            _ => new JobEntry(jobId, "Background Job", stage, Math.Clamp(progress, 0, 100), state, null, [], Guid.Empty, timeProvider.GetUtcNow()),
            (_, existing) => existing with
            {
                Progress = Math.Clamp(progress, 0, 100),
                Stage = stage,
                State = state,
                UpdatedAtUtc = timeProvider.GetUtcNow()
            });

        return Task.CompletedTask;
    }

    public Task MarkCompletedAsync(
        string jobId,
        string stage,
        CancellationToken cancellationToken = default)
    {
        _jobs.AddOrUpdate(
            jobId,
            _ => new JobEntry(jobId, "Background Job", stage, 100, AsyncJobState.Completed, null, [], Guid.Empty, timeProvider.GetUtcNow()),
            (_, existing) => existing with
            {
                Progress = 100,
                Stage = stage,
                State = AsyncJobState.Completed,
                UpdatedAtUtc = timeProvider.GetUtcNow()
            });

        return Task.CompletedTask;
    }

    public Task MarkFailedAsync(
        string jobId,
        string stage,
        string errorMessage,
        CancellationToken cancellationToken = default)
    {
        _jobs.AddOrUpdate(
            jobId,
            _ => new JobEntry(jobId, "Background Job", stage, 100, AsyncJobState.Failed, errorMessage, [], Guid.Empty, timeProvider.GetUtcNow()),
            (_, existing) => existing with
            {
                Progress = 100,
                Stage = stage,
                State = AsyncJobState.Failed,
                Error = errorMessage,
                UpdatedAtUtc = timeProvider.GetUtcNow()
            });

        return Task.CompletedTask;
    }

    public async Task<AsyncJobStatusDto?> GetStatusAsync(
        string jobId,
        CancellationToken cancellationToken = default)
    {
        var record = await GetStatusWithOwnerAsync(jobId, cancellationToken);
        return record?.Status;
    }

    public Task<AsyncJobAccessRecord?> GetStatusWithOwnerAsync(
        string jobId,
        CancellationToken cancellationToken = default)
    {
        if (!_jobs.TryGetValue(jobId, out var entry))
        {
            return Task.FromResult<AsyncJobAccessRecord?>(null);
        }

        return Task.FromResult<AsyncJobAccessRecord?>(new AsyncJobAccessRecord(MapDto(entry), entry.RequestedByUserId));
    }

    public Task<IReadOnlyList<AsyncJobStatusDto>> GetRecentAsync(
        Guid? requestedByUserId,
        int take = 20,
        CancellationToken cancellationToken = default)
    {
        var boundedTake = Math.Clamp(take, 1, 50);
        IReadOnlyList<AsyncJobStatusDto> items = _jobs.Values
            .Where(entry => !requestedByUserId.HasValue || entry.RequestedByUserId == requestedByUserId.Value)
            .OrderByDescending(entry => entry.UpdatedAtUtc)
            .Take(boundedTake)
            .Select(MapDto)
            .ToArray();

        return Task.FromResult(items);
    }

    private static AsyncJobStatusDto MapDto(JobEntry entry)
    {
        var statusLabel = entry.State switch
        {
            AsyncJobState.Queued => "queued",
            AsyncJobState.Running => "running",
            AsyncJobState.Completed => "completed",
            _ => "failed"
        };

        return new AsyncJobStatusDto(
            entry.JobId,
            entry.Title,
            entry.Stage,
            entry.Progress,
            statusLabel,
            entry.Error,
            entry.InvalidateKeys);
    }

    private sealed record JobEntry(
        string JobId,
        string Title,
        string Stage,
        int Progress,
        AsyncJobState State,
        string? Error,
        IReadOnlyList<string> InvalidateKeys,
        Guid RequestedByUserId,
        DateTimeOffset UpdatedAtUtc);
}
