namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class LqaQueueService(
    LocalizationAiDbContext dbContext,
    IContentCatalogAiApi catalogAiApi,
    IDeterministicRuleQaService ruleQaService,
    GlossaryCacheService glossaryCache,
    ICurrentUserContext currentUserContext,
    IActivityAuditPublicApi auditApi,
    TimeProvider timeProvider) : ILqaQueueService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly string[] ProjectSlots = ["sky", "mint", "peach"];

    public async Task<LqaQueueResponseDto> GetQueueAsync(
        string? search,
        string? filter,
        string? projectId,
        string? locale,
        string? sort,
        CancellationToken cancellationToken = default)
    {
        var scopedSegments = await catalogAiApi.GetScopedLqaPendingSegmentsAsync(
            currentUserContext.AccessibleProjectIds,
            currentUserContext.AccessibleEnvironmentIds,
            currentUserContext.IsAdmin,
            cancellationToken);

        var slotMap = new Dictionary<Guid, string>();
        var allMapped = new List<(LqaQueueItemDto Dto, bool HasBlockingError)>(scopedSegments.Count);

        foreach (var seg in scopedSegments)
        {
            if (!slotMap.TryGetValue(seg.ProjectId, out var slot))
            {
                slot = ProjectSlots[slotMap.Count % ProjectSlots.Length];
                slotMap[seg.ProjectId] = slot;
            }

            var (dto, hasBlockingError) = await MapToQueueItemAsync(seg, slot, cancellationToken);
            allMapped.Add((dto, hasBlockingError));
        }

        var qaErrorCount = allMapped.Count(x => x.Dto.Category == "qa_error");
        var aiDraftCount = allMapped.Count(x => x.Dto.Category == "ai_draft");
        var outdatedCount = allMapped.Count(x => x.Dto.Category == "outdated");
        var blockingCount = allMapped.Count(x => x.HasBlockingError);
        var passingCount = Math.Max(0, allMapped.Count - blockingCount);
        var avgConfidence = allMapped.Count == 0 ? 100 : (int)Math.Round(allMapped.Average(x => x.Dto.Confidence));

        var utcToday = timeProvider.GetUtcNow().UtcDateTime.Date;
        var approvedToday = await dbContext.LqaReviewDecisions
            .AsNoTracking()
            .CountAsync(d => d.Decision == LqaDecisionType.Approved && d.CreatedAtUtc >= utcToday, cancellationToken);

        var scopeNames = allMapped.Select(x => x.Dto.ProjectName).Distinct(StringComparer.Ordinal).ToArray();
        var scopeSummary = scopeNames.Length == 0 ? "Assigned Projects" : string.Join(", ", scopeNames);

        var filtered = ApplyQueueFilters(allMapped.Select(x => x.Dto), search, filter, projectId, locale, sort);

        var summary = new LqaQueueSummaryDto(
            allMapped.Count, blockingCount, passingCount, avgConfidence, approvedToday, scopeSummary,
            new LqaFilterCountsDto(allMapped.Count, qaErrorCount, aiDraftCount, outdatedCount));

        return new LqaQueueResponseDto(filtered, summary);
    }

    private static LqaQueueItemDto[] ApplyQueueFilters(
        IEnumerable<LqaQueueItemDto> items,
        string? search,
        string? filter,
        string? projectId,
        string? locale,
        string? sort)
    {
        if (!string.IsNullOrWhiteSpace(projectId) && !string.Equals(projectId, "all", StringComparison.OrdinalIgnoreCase))
            items = items.Where(i => string.Equals(i.ProjectId, projectId.Trim(), StringComparison.OrdinalIgnoreCase));

        if (!string.IsNullOrWhiteSpace(locale) && !string.Equals(locale, "all", StringComparison.OrdinalIgnoreCase))
            items = items.Where(i => string.Equals(i.Locale, locale.Trim(), StringComparison.OrdinalIgnoreCase));

        if (!string.IsNullOrWhiteSpace(filter) && !string.Equals(filter, "all", StringComparison.OrdinalIgnoreCase))
            items = items.Where(i => string.Equals(i.Category, filter.Trim(), StringComparison.OrdinalIgnoreCase));

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            items = items.Where(i =>
                i.KeyPath.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                i.SourceText.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                i.TargetText.Contains(term, StringComparison.OrdinalIgnoreCase));
        }

        items = string.Equals(sort, "highest_confidence", StringComparison.OrdinalIgnoreCase)
            ? items.OrderByDescending(i => i.Confidence)
            : items.OrderBy(i => i.Confidence);

        return items.ToArray();
    }
}
