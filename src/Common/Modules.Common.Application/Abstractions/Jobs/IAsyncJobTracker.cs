namespace Modules.Common.Application.Abstractions.Jobs;

public enum AsyncJobState
{
    Queued = 0,
    Running = 1,
    Completed = 2,
    Failed = 3
}

public sealed record AsyncJobStatusDto(
    string JobId,
    string Title,
    string Stage,
    int Progress,
    string Status,
    string? Error,
    IReadOnlyList<string>? InvalidateKeys);

public sealed record AsyncJobAccessRecord(
    AsyncJobStatusDto Status,
    Guid RequestedByUserId);

public sealed record AsyncJobCreateRequest(
    string JobId,
    string JobType,
    string Title,
    string InitialStage,
    Guid RequestedByUserId,
    Guid? ProjectId = null,
    Guid? EnvironmentId = null,
    IReadOnlyList<string>? InvalidateKeys = null);

public interface IAsyncJobTracker
{
    Task<string> CreateQueuedAsync(
        string jobId,
        string title,
        string initialStage,
        IReadOnlyList<string>? invalidateKeys = null,
        CancellationToken cancellationToken = default);

    Task<string> CreateJobAsync(
        AsyncJobCreateRequest request,
        CancellationToken cancellationToken = default);

    Task UpdateProgressAsync(
        string jobId,
        int progress,
        string stage,
        AsyncJobState state = AsyncJobState.Running,
        CancellationToken cancellationToken = default);

    Task MarkCompletedAsync(
        string jobId,
        string stage,
        CancellationToken cancellationToken = default);

    Task MarkFailedAsync(
        string jobId,
        string stage,
        string errorMessage,
        CancellationToken cancellationToken = default);

    Task<AsyncJobStatusDto?> GetStatusAsync(
        string jobId,
        CancellationToken cancellationToken = default);

    Task<AsyncJobAccessRecord?> GetStatusWithOwnerAsync(
        string jobId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AsyncJobStatusDto>> GetRecentAsync(
        Guid? requestedByUserId,
        int take = 20,
        CancellationToken cancellationToken = default);
}
