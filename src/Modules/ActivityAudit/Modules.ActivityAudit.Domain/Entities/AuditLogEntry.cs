namespace Modules.ActivityAudit.Domain.Entities;

public enum AuditActorRoleType
{
    Human = 0,
    AiEngine = 1,
    ApiToken = 2,
    System = 3
}

public sealed class AuditLogEntry
{
    private AuditLogEntry()
    {
    }

    public long SequenceNumber { get; private set; }
    public Guid EventId { get; private set; }
    public DateTimeOffset OccurredAtUtc { get; private set; }
    public Guid? ActorUserId { get; private set; }
    public string ActorEmail { get; private set; } = string.Empty;
    public string ActorName { get; private set; } = string.Empty;
    public AuditActorRoleType ActorType { get; private set; }
    public Guid? ProjectId { get; private set; }
    public string? ProjectName { get; private set; }
    public Guid? EnvironmentId { get; private set; }
    public string? EnvironmentName { get; private set; }
    public Guid? ContainerId { get; private set; }
    public string ActionType { get; private set; } = string.Empty;
    public string TargetKey { get; private set; } = string.Empty;
    public string CorrelationId { get; private set; } = string.Empty;
    public string? MandatoryReason { get; private set; }
    public string BeforeAfterDiff { get; private set; } = "{}";
    public string PreviousHash { get; private set; } = AuditHashChainCalculator.GenesisHash;
    public string CurrentHash { get; private set; } = AuditHashChainCalculator.GenesisHash;

    public static AuditLogEntry Create(
        Guid eventId,
        DateTimeOffset occurredAtUtc,
        Guid? actorUserId,
        string actorEmail,
        string actorName,
        AuditActorRoleType actorType,
        Guid? projectId,
        string? projectName,
        Guid? environmentId,
        string? environmentName,
        Guid? containerId,
        string actionType,
        string targetKey,
        string correlationId,
        string? mandatoryReason,
        string redactedBeforeAfterDiffJson,
        string previousHash)
    {
        Guard.AgainstDefaultGuid(eventId);
        Guard.AgainstNullOrWhiteSpace(actorEmail);
        Guard.AgainstNullOrWhiteSpace(actionType);
        Guard.AgainstNullOrWhiteSpace(correlationId);
        Guard.AgainstNullOrWhiteSpace(previousHash);

        return new AuditLogEntry
        {
            EventId = eventId,
            OccurredAtUtc = occurredAtUtc.ToUniversalTime(),
            ActorUserId = actorUserId,
            ActorEmail = actorEmail.Trim(),
            ActorName = string.IsNullOrWhiteSpace(actorName) ? actorEmail.Trim() : actorName.Trim(),
            ActorType = actorType,
            ProjectId = projectId,
            ProjectName = projectName?.Trim(),
            EnvironmentId = environmentId,
            EnvironmentName = environmentName?.Trim(),
            ContainerId = containerId,
            ActionType = actionType.Trim(),
            TargetKey = targetKey?.Trim() ?? string.Empty,
            CorrelationId = correlationId.Trim(),
            MandatoryReason = string.IsNullOrWhiteSpace(mandatoryReason) ? null : mandatoryReason.Trim(),
            BeforeAfterDiff = string.IsNullOrWhiteSpace(redactedBeforeAfterDiffJson) ? "{}" : redactedBeforeAfterDiffJson,
            PreviousHash = previousHash,
            CurrentHash = AuditHashChainCalculator.GenesisHash
        };
    }

    public void SealHash(long assignedSequenceNumber)
    {
        SequenceNumber = assignedSequenceNumber;
        CurrentHash = AuditHashChainCalculator.ComputeEntryHash(
            PreviousHash,
            assignedSequenceNumber,
            EventId,
            OccurredAtUtc,
            ActorEmail,
            ActorType,
            ProjectId,
            EnvironmentId,
            ActionType,
            CorrelationId,
            MandatoryReason,
            BeforeAfterDiff);
    }

    public string ComputeExpectedHash() =>
        AuditHashChainCalculator.ComputeEntryHash(
            PreviousHash,
            SequenceNumber,
            EventId,
            OccurredAtUtc,
            ActorEmail,
            ActorType,
            ProjectId,
            EnvironmentId,
            ActionType,
            CorrelationId,
            MandatoryReason,
            BeforeAfterDiff);
}