namespace Modules.ActivityAudit.Features.Abstractions;

public sealed record AuditEventDto(
    string Id,
    Guid EventId,
    long SequenceNumber,
    string Timestamp,
    DateTimeOffset OccurredAtUtc,
    string ActorName,
    string ActorEmail,
    string ActorType,
    string Action,
    string ActionType,
    string ProjectId,
    string ProjectName,
    Guid? EnvironmentId,
    string EnvironmentName,
    Guid? ContainerId,
    string TargetKey,
    string BeforeValue,
    string AfterValue,
    JsonNode? BeforeAfterDiff,
    string Sha256Hash,
    string PreviousHash,
    string CurrentHash,
    string CorrelationId,
    string? HotfixReason,
    string? MandatoryReason);

public sealed record AuditKpisDto(
    int VisibleEvents,
    int ProdHotfixEvents,
    int AiRuns,
    int RbacSoftDeleteActions);

public sealed record AuditEventsKeysetPageDto(
    IReadOnlyList<AuditEventDto> Items,
    string? NextCursor,
    bool HasMore,
    int TotalScopedCount,
    string ScopeLabel,
    bool IsAdmin,
    string ChainStatus,
    AuditKpisDto Kpis);

public sealed record AdminAuditOffsetPageDto(
    IReadOnlyList<AuditEventDto> Items,
    int? NextCursor,
    int TotalScopedCount,
    string ScopeLabel,
    bool IsAdmin,
    string ChainStatus,
    AuditKpisDto Kpis);

public sealed record AuditChainVerificationDto(
    bool IsValid,
    int CheckedCount,
    long? FirstTamperedSequenceNumber,
    bool Verified,
    string RootHash,
    string VerifiedAt);

public sealed record AuditEventsQueryCriteria(
    string? Tab,
    Guid? ProjectId,
    Guid? EnvironmentId,
    string? EnvironmentName,
    string? ActorType,
    string? ActionType,
    string? Search,
    DateTimeOffset? CursorOccurredAtUtc,
    long? CursorSequenceNumber,
    int OffsetCursor,
    int Limit);

public interface IActivityAuditQueryService
{
    Task<AuditEventsKeysetPageDto> GetKeysetPageAsync(
        AuditEventsQueryCriteria criteria,
        CancellationToken cancellationToken = default);

    Task<AdminAuditOffsetPageDto> GetAdminOffsetPageAsync(
        AuditEventsQueryCriteria criteria,
        CancellationToken cancellationToken = default);

    Task<Result<AuditEventDto>> GetEventByIdAsync(
        Guid eventId,
        CancellationToken cancellationToken = default);

    Task<AuditChainVerificationDto> VerifyChainAsync(
        CancellationToken cancellationToken = default);
}