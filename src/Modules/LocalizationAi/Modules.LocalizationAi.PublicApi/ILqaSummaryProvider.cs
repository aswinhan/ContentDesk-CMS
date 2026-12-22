namespace Modules.LocalizationAi.PublicApi;

public sealed record ScopedLqaPreviewItemDto(
    string Id,
    string ProjectId,
    string ProjectName,
    string ProjectSlot,
    string KeyPath,
    string Locale,
    string RuleQaLabel,
    string RuleQaStatus);

public sealed record ScopedLqaSummaryResult(
    int PendingCount,
    int BlockingRuleQaCount,
    int AiDraftCount,
    int OutdatedCount,
    IReadOnlyList<ScopedLqaPreviewItemDto> TopReviewItems,
    IReadOnlyDictionary<Guid, int> PendingCountByProject);

public interface ILqaSummaryProvider
{
    Task<ScopedLqaSummaryResult> GetScopedSummaryAsync(
        IReadOnlyCollection<Guid> accessibleProjectIds,
        IReadOnlyCollection<Guid> accessibleEnvironmentIds,
        bool isAdmin = false,
        int previewTake = 3,
        CancellationToken cancellationToken = default);
}
