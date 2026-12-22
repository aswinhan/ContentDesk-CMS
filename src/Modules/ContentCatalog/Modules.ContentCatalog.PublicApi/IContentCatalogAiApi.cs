namespace Modules.ContentCatalog.PublicApi;

public sealed record BatchAiScopeInfoDto(
    Guid ProjectId,
    string ProjectName,
    Guid EnvironmentId,
    string EnvironmentName,
    Guid ContainerId,
    string ContainerSlug,
    bool IsActiveProduction);

public sealed record AiSourceKeyDto(
    Guid KeyId,
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    string KeyIdentifier,
    string? ContextNotes,
    int? MaxCharacterLimit,
    bool IsHtml,
    string EnUsValue,
    IReadOnlyDictionary<string, string> ExistingTargetStatuses);

public sealed record AiTranslationDraftWriteItem(
    Guid StaticTextKeyId,
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    string LocaleCode,
    string TranslatedText,
    byte ConfidenceScore,
    string RuleQaFlagsJson,
    bool HasAnyQaFlag);

public sealed record AiTranslationDraftWriteResult(
    int WrittenCount,
    int AiDraftCount,
    int NeedsReviewCount);

public sealed record LqaSegmentRecordDto(
    Guid StaticTextValueId,
    Guid StaticTextKeyId,
    Guid ProjectId,
    string ProjectName,
    Guid EnvironmentId,
    string EnvironmentName,
    Guid ContainerId,
    string ContainerSlug,
    string KeyIdentifier,
    string LocaleCode,
    string SourceText,
    string? PreviousSourceText,
    string TargetText,
    int? MaxCharacterLimit,
    bool IsHtml,
    string Status,
    byte ConfidenceScore,
    string RuleQaFlagsJson,
    bool IsOutdated,
    DateTimeOffset UpdatedAtUtc);

public sealed record LqaApprovalTargetInfoDto(
    Guid StaticTextValueId,
    Guid StaticTextKeyId,
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    string KeyIdentifier,
    string LocaleCode,
    string SourceText,
    string PreviousTargetText,
    string TargetText,
    string PreviousStatus,
    byte? ConfidenceScore,
    string RuleQaFlagsJson);

public interface IContentCatalogAiApi
{
    Task<BatchAiScopeInfoDto?> ResolveScopeInfoAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default);

    Task<string?> ResolveProjectNameAsync(
        Guid projectId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> GetActiveTargetLocalesAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AiSourceKeyDto>> GetBatchAiSourceKeysAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        IReadOnlyList<Guid>? keyIds,
        CancellationToken cancellationToken = default);

    Task<AiTranslationDraftWriteResult> UpsertAiTranslationDraftsAsync(
        IReadOnlyList<AiTranslationDraftWriteItem> items,
        Guid? actorUserId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<LqaSegmentRecordDto>> GetScopedLqaPendingSegmentsAsync(
        IReadOnlyCollection<Guid> projectIds,
        IReadOnlyCollection<Guid> environmentIds,
        bool isAdmin = false,
        CancellationToken cancellationToken = default);

    Task<LqaSegmentRecordDto?> GetLqaSegmentByValueIdAsync(
        Guid staticTextValueId,
        CancellationToken cancellationToken = default);

    Task<LqaSegmentRecordDto?> UpdateLqaSegmentTextAsync(
        Guid staticTextValueId,
        string targetText,
        string ruleQaFlagsJson,
        Guid? reviewerUserId,
        CancellationToken cancellationToken = default);

    Task<LqaApprovalTargetInfoDto?> ApproveLqaSegmentAsync(
        Guid staticTextValueId,
        string? editedTargetText,
        string ruleQaFlagsJson,
        Guid? reviewerUserId,
        CancellationToken cancellationToken = default);

    Task<LqaApprovalTargetInfoDto?> RejectLqaSegmentAsync(
        Guid staticTextValueId,
        string reason,
        Guid? reviewerUserId,
        CancellationToken cancellationToken = default);

    Task<int> GetEnvironmentLqaPendingCountAsync(
        Guid projectId,
        Guid environmentId,
        CancellationToken cancellationToken = default);
}
