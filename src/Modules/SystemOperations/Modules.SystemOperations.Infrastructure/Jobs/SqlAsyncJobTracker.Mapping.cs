namespace Modules.SystemOperations.Infrastructure.Jobs;

internal sealed partial class SqlAsyncJobTracker
{
    private Guid ResolveCurrentUserId()
    {
        var httpContext = httpContextAccessor?.HttpContext;
        if (httpContext is null)
        {
            return Guid.Empty;
        }

        if (httpContext.Items[UserSecurityContextMiddleware.SnapshotItemKey] is UserSecuritySnapshot snapshot)
        {
            return snapshot.UserId;
        }

        var rawId = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? httpContext.User.FindFirstValue("sub");

        return Guid.TryParse(rawId, out var parsed) ? parsed : Guid.Empty;
    }

    internal static Guid ResolveJobGuid(string jobId)
    {
        if (Guid.TryParse(jobId, out var direct))
        {
            return direct;
        }

        var lastDashIndex = jobId.LastIndexOf('-');
        if (lastDashIndex >= 0 && lastDashIndex + 1 < jobId.Length)
        {
            var suffix = jobId[(lastDashIndex + 1)..];
            if (suffix.Length == 32 && Guid.TryParseExact(suffix, "N", out var suffixGuid))
            {
                return suffixGuid;
            }
        }

        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(jobId));
        return new Guid(hash.AsSpan(0, 16));
    }

    private static BackgroundJobType InferJobType(string? jobId)
    {
        if (string.IsNullOrWhiteSpace(jobId))
        {
            return BackgroundJobType.BatchAi;
        }

        if (jobId.StartsWith("job-env", StringComparison.OrdinalIgnoreCase) ||
            jobId.StartsWith("job-clone", StringComparison.OrdinalIgnoreCase))
        {
            return BackgroundJobType.CloneEnvironment;
        }

        if (jobId.StartsWith("job-ctr", StringComparison.OrdinalIgnoreCase))
        {
            return BackgroundJobType.DuplicateContainer;
        }

        if (jobId.StartsWith("job-dup", StringComparison.OrdinalIgnoreCase))
        {
            return BackgroundJobType.DuplicateProject;
        }

        return BackgroundJobType.BatchAi;
    }

    private static BackgroundJobType ParseJobType(string? rawJobType, string jobId) =>
        Enum.TryParse<BackgroundJobType>(rawJobType, ignoreCase: true, out var parsed)
            ? parsed
            : InferJobType(jobId);

    private static BackgroundJobStatus MapToEntityStatus(AsyncJobState state) => state switch
    {
        AsyncJobState.Queued => BackgroundJobStatus.Queued,
        AsyncJobState.Running => BackgroundJobStatus.Running,
        AsyncJobState.Completed => BackgroundJobStatus.Completed,
        _ => BackgroundJobStatus.Failed
    };

    private static AsyncJobStatusDto MapDto(BackgroundJob entity)
    {
        JobPayloadSummary? payload = null;
        try
        {
            payload = JsonSerializer.Deserialize<JobPayloadSummary>(entity.PayloadSummaryJson, JsonOptions);
        }
        catch (JsonException)
        {
            payload = null;
        }

        var statusLabel = entity.Status switch
        {
            BackgroundJobStatus.Queued => "queued",
            BackgroundJobStatus.Running => "running",
            BackgroundJobStatus.Completed or BackgroundJobStatus.PartiallyCompleted => "completed",
            _ => "failed"
        };

        return new AsyncJobStatusDto(
            payload?.JobId ?? entity.Id.ToString("D"),
            payload?.Title ?? entity.JobType.ToString(),
            entity.StageLabel,
            entity.ProgressPercent,
            statusLabel,
            entity.ErrorDetails,
            payload?.InvalidateKeys ?? []);
    }

    private sealed record JobPayloadSummary(
        string JobId,
        string Title,
        IReadOnlyList<string> InvalidateKeys);
}