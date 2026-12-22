namespace Modules.ActivityAudit.PublicApi;

public enum AuditActorType
{
    Human = 0,
    AiEngine = 1,
    ApiToken = 2,
    System = 3
}

public sealed record AuditEntryRequest(
    Guid? ActorUserId,
    string ActorEmail,
    string? ActorName,
    AuditActorType ActorType,
    Guid? ProjectId,
    string? ProjectName,
    Guid? EnvironmentId,
    string? EnvironmentName,
    Guid? ContainerId,
    string ActionType,
    string? TargetKey,
    string? BeforeValue,
    string? AfterValue,
    string CorrelationId,
    string? MandatoryReason,
    JsonNode? BeforeAfterDiff = null);

public sealed record AuditAppendResult(
    Guid EventId,
    long SequenceNumber,
    string CurrentHash);

public sealed record AuditRecentEventDto(
    Guid EventId,
    long SequenceNumber,
    DateTimeOffset OccurredAtUtc,
    string ActorName,
    string ActorEmail,
    AuditActorType ActorType,
    Guid? ProjectId,
    string? ProjectName,
    Guid? EnvironmentId,
    string? EnvironmentName,
    string ActionType,
    string TargetKey,
    string BeforeValue,
    string AfterValue,
    string CurrentHash,
    string? MandatoryReason);

public interface IActivityAuditPublicApi
{
    Task<AuditAppendResult> AppendAsync(
        AuditEntryRequest request,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AuditRecentEventDto>> GetRecentScopedAsync(
        int take = 5,
        CancellationToken cancellationToken = default);
}