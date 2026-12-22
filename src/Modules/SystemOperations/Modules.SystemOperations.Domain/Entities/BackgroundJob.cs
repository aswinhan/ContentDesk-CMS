namespace Modules.SystemOperations.Domain.Entities;

public enum BackgroundJobType
{
    CloneEnvironment = 0,
    DuplicateProject = 1,
    DuplicateContainer = 2,
    BatchAi = 3
}

public enum BackgroundJobStatus
{
    Queued = 0,
    Running = 1,
    Completed = 2,
    PartiallyCompleted = 3,
    Failed = 4
}

public sealed class BackgroundJob : Entity
{
    private BackgroundJob()
    {
    }

    public BackgroundJobType JobType { get; private set; }
    public Guid? ProjectId { get; private set; }
    public Guid? EnvironmentId { get; private set; }
    public BackgroundJobStatus Status { get; private set; }
    public byte ProgressPercent { get; private set; }
    public string StageLabel { get; private set; } = string.Empty;
    public string PayloadSummaryJson { get; private set; } = "{}";
    public string? ErrorDetails { get; private set; }
    public Guid RequestedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }

    public static BackgroundJob CreateQueued(
        Guid id,
        BackgroundJobType jobType,
        Guid? projectId,
        Guid? environmentId,
        string stageLabel,
        string payloadSummaryJson,
        Guid requestedByUserId,
        DateTimeOffset createdAtUtc)
    {
        Guard.AgainstDefaultGuid(id);

        return new BackgroundJob
        {
            Id = id,
            JobType = jobType,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            Status = BackgroundJobStatus.Queued,
            ProgressPercent = 0,
            StageLabel = TruncateStage(stageLabel),
            PayloadSummaryJson = string.IsNullOrWhiteSpace(payloadSummaryJson) ? "{}" : payloadSummaryJson,
            ErrorDetails = null,
            RequestedByUserId = requestedByUserId,
            CreatedAtUtc = createdAtUtc.ToUniversalTime(),
            CompletedAtUtc = null
        };
    }

    public void UpdateProgress(int progressPercent, string stageLabel, BackgroundJobStatus status, DateTimeOffset utcNow)
    {
        ProgressPercent = (byte)Math.Clamp(progressPercent, 0, 100);
        StageLabel = TruncateStage(stageLabel);
        Status = status;

        if (status is BackgroundJobStatus.Completed or BackgroundJobStatus.PartiallyCompleted or BackgroundJobStatus.Failed)
        {
            CompletedAtUtc = utcNow.ToUniversalTime();
        }
    }

    public void MarkCompleted(string stageLabel, DateTimeOffset utcNow)
    {
        ProgressPercent = 100;
        StageLabel = TruncateStage(stageLabel);
        Status = BackgroundJobStatus.Completed;
        CompletedAtUtc = utcNow.ToUniversalTime();
    }

    public void MarkFailed(string stageLabel, string errorDetails, DateTimeOffset utcNow)
    {
        ProgressPercent = 100;
        StageLabel = TruncateStage(stageLabel);
        Status = BackgroundJobStatus.Failed;
        ErrorDetails = errorDetails;
        CompletedAtUtc = utcNow.ToUniversalTime();
    }

    private static string TruncateStage(string? stageLabel)
    {
        if (string.IsNullOrWhiteSpace(stageLabel))
        {
            return "Processing...";
        }

        var trimmed = stageLabel.Trim();
        return trimmed.Length <= 150 ? trimmed : trimmed[..150];
    }
}