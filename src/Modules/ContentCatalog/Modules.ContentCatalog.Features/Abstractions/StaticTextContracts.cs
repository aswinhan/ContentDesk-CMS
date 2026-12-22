using System.Text.Json.Serialization;

namespace Modules.ContentCatalog.Features.Abstractions;

public sealed record StaticTextLocaleDto(
    string Locale,
    string Value,
    string Status,
    int? LqaConfidence,
    bool IsOutdated,
    bool IsFallback,
    IReadOnlyList<RuleQaFlag> RuleQaFlags,
    string UpdatedBy,
    string UpdatedAt);

public sealed record StaticTextKeyDto(
    string Id,
    string ProjectId,
    string EnvironmentId,
    string ContainerId,
    string KeyPath,
    string EnUsValue,
    string? TranslatorNotes,
    string FormatMode,
    int MaxLength,
    IReadOnlyList<string> ProtectedTokens,
    IReadOnlyDictionary<string, StaticTextLocaleDto> Translations);

public sealed record StaticTextListResponseDto(
    IReadOnlyList<StaticTextKeyDto> Items,
    int Total,
    string? NextCursor);

public sealed record StaticTextVersionDto(
    int Version,
    string Timestamp,
    string Actor,
    string Status,
    string Reason,
    string EnUsValue,
    string? LocaleCode,
    string? ValueText,
    string? ActorType);

public sealed record StaticTextDetailResponseDto(
    StaticTextKeyDto Key,
    IReadOnlyList<string> TargetLocales,
    IReadOnlyList<StaticTextVersionDto> History,
    IReadOnlyList<string> ForbiddenTerms);

public sealed record CheckKeyAvailabilityDto(bool Available);

public sealed record SaveStaticTextResultDto(
    StaticTextKeyDto Key,
    string AuditHash);

public sealed record SoftDeleteBatchResultDto(
    IReadOnlyList<string> DeletedIds,
    string AuditHash);

public sealed record StaticTextFilterCountsDto(
    int All,
    int Published,
    [property: JsonPropertyName("needs_review")] int NeedsReview,
    [property: JsonPropertyName("ai_draft")] int AiDraft,
    int Missing);

public sealed record ContainerWorkspaceSummaryDto(
    int TotalKeys,
    double PublishedPct,
    int NeedsReviewCount,
    int FallbackCount,
    IReadOnlyList<string> TargetLocales,
    StaticTextFilterCountsDto FilterCounts);

public sealed record ContainerWorkspaceSegmentBreakdownDto(
    int PublishedPct,
    int ReviewPct,
    int FallbackPct);

public sealed record ContainerWorkspaceContainerDto(
    string Id,
    string ProjectId,
    string EnvironmentId,
    string Slug,
    string Name,
    string Description,
    int StaticTextCount,
    int SvgCount,
    int PendingLqa,
    int CompletionPct,
    ContainerWorkspaceSegmentBreakdownDto SegmentBreakdown,
    string SlotColor,
    string FocusType,
    string UpdatedAt);

public sealed record ContainerWorkspaceResponseDto(
    ContainerWorkspaceContainerDto Container,
    ContainerWorkspaceSummaryDto Summary);
