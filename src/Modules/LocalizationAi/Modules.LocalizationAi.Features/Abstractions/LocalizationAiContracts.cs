namespace Modules.LocalizationAi.Features.Abstractions;

public sealed record AiProviderConfigDto(
    string Provider,
    string ModelDeployment,
    string EndpointUrl,
    string MaskedApiKey,
    string RawApiKey,
    string Temperature,
    string RegisterTone,
    bool StrictSymbolLock,
    bool MandatoryLqaGate,
    bool ExcludeSvgFromAi,
    string ConnectionStatus,
    int LatencyMs,
    string LastTestedAt);

public sealed record UpdateAiProviderRequest(
    string? Provider,
    string? ModelDeployment,
    string? EndpointUrl,
    string? RawApiKey,
    string? Temperature,
    string? RegisterTone,
    bool? StrictSymbolLock,
    bool? MandatoryLqaGate);

public sealed record TestAiProviderRequest(string? Provider, string? EndpointUrl);

public sealed record TestAiProviderResponseDto(
    bool Ok,
    string Provider,
    string EndpointUrl,
    int LatencyMs,
    string TestedAt);

public sealed record GlossaryEntryDto(
    string Id,
    string Term,
    string TargetLocale,
    string PreferredTranslation,
    bool Forbidden,
    string Domain,
    string RuleType,
    string Scope,
    string ScopeLabel,
    IReadOnlyDictionary<string, string> Equivalents,
    int UsageCount,
    bool Enabled,
    bool OverriddenByProject);

public sealed record GlossarySummaryDto(int TotalGlossaryTerms, int TotalTmPairs);

public sealed record GlossaryListResponseDto(
    IReadOnlyList<GlossaryEntryDto> Items,
    GlossarySummaryDto Summary);

public sealed record CreateGlossaryTermRequest(
    string Term,
    string RuleType,
    string Scope,
    string? PreferredTranslation,
    IReadOnlyDictionary<string, string>? Equivalents,
    string? Domain);

public sealed record UpdateGlossaryTermRequest(
    bool? Enabled,
    string? PreferredTranslation,
    IReadOnlyDictionary<string, string>? Equivalents,
    string? Domain);

public sealed record TmEntryDto(
    string Id,
    string SourceText,
    string TargetLocale,
    string TargetText,
    string Scope,
    string ScopeLabel,
    int UsageCount,
    string ApprovedBy,
    string UpdatedAt);

public sealed record TmListResponseDto(IReadOnlyList<TmEntryDto> Items);

public sealed record BatchAiRequest(
    Guid ProjectId,
    Guid EnvId,
    Guid ContainerId,
    IReadOnlyList<Guid>? KeyIds,
    IReadOnlyList<string> TargetLocales,
    string? Tone,
    bool OverwriteExisting,
    string? HotfixReason);

public sealed record ContainerBatchAiRequest(
    IReadOnlyList<Guid>? KeyIds,
    IReadOnlyList<string> TargetLocales,
    string? Tone,
    bool OverwriteExisting,
    string? HotfixReason);

public sealed record BatchAiStartResponseDto(string JobId);

public sealed record LqaQueueItemDto(
    string Id,
    string ProjectId,
    string ProjectName,
    string ProjectSlot,
    string EnvironmentId,
    string EnvironmentName,
    string ContainerId,
    string ContainerSlug,
    string KeyPath,
    string Locale,
    string Category,
    int Confidence,
    string SourceText,
    string? PreviousSourceText,
    string TargetText,
    int MaxLength,
    string? AiCritique,
    string? SuggestedFix,
    string UpdatedAt);

public sealed record LqaFilterCountsDto(
    int All,
    [property: JsonPropertyName("qa_error")] int QaError,
    [property: JsonPropertyName("ai_draft")] int AiDraft,
    int Outdated);

public sealed record LqaQueueSummaryDto(
    int PendingCount,
    int BlockingErrorCount,
    int PassingCount,
    int AvgConfidence,
    int ApprovedToday,
    string ScopeSummary,
    LqaFilterCountsDto FilterCounts);

public sealed record LqaQueueResponseDto(
    IReadOnlyList<LqaQueueItemDto> Items,
    LqaQueueSummaryDto Summary);

public sealed record SaveLqaEditRequest(string TargetText);
public sealed record SaveLqaEditResponseDto(LqaQueueItemDto Item);
public sealed record ApproveLqaItemRequest(string? TargetText);
public sealed record ApproveLqaItemResponseDto(string ApprovedId, string AuditHash);
public sealed record RejectLqaItemRequest(string Reason);
public sealed record RejectLqaItemResponseDto(string RejectedId, string AuditHash);
public sealed record ApprovePassingLqaResponseDto(IReadOnlyList<string> ApprovedIds, int ApprovedCount);
