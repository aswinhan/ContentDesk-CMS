namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed class LqaSummaryProvider(
    IContentCatalogAiApi catalogAiApi,
    IDeterministicRuleQaService ruleQaService) : ILqaSummaryProvider
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly string[] Slots = ["sky", "mint", "peach"];

    public async Task<ScopedLqaSummaryResult> GetScopedSummaryAsync(
        IReadOnlyCollection<Guid> accessibleProjectIds,
        IReadOnlyCollection<Guid> accessibleEnvironmentIds,
        bool isAdmin = false,
        int previewTake = 3,
        CancellationToken cancellationToken = default)
    {
        if (!isAdmin && (accessibleProjectIds.Count == 0 || accessibleEnvironmentIds.Count == 0))
        {
            return new ScopedLqaSummaryResult(0, 0, 0, 0, [], new Dictionary<Guid, int>());
        }

        var segments = await catalogAiApi.GetScopedLqaPendingSegmentsAsync(
            accessibleProjectIds, accessibleEnvironmentIds, isAdmin, cancellationToken);

        if (segments.Count == 0)
        {
            return new ScopedLqaSummaryResult(0, 0, 0, 0, [], new Dictionary<Guid, int>());
        }

        var blockingCount = 0;
        var aiDraftCount = 0;
        var outdatedCount = 0;
        var byProject = new Dictionary<Guid, int>();
        var slotMap = new Dictionary<Guid, string>();
        var previewItems = new List<ScopedLqaPreviewItemDto>(Math.Max(0, previewTake));

        foreach (var seg in segments)
        {
            if (!slotMap.TryGetValue(seg.ProjectId, out var slot))
            {
                slot = Slots[slotMap.Count % Slots.Length];
                slotMap[seg.ProjectId] = slot;
            }

            byProject[seg.ProjectId] = byProject.GetValueOrDefault(seg.ProjectId, 0) + 1;

            var flags = EvaluateCurrentFlags(seg);
            var hasBlockingError = flags.Any(f => f.Severity == RuleQaSeverity.Error);
            var hasWarning = flags.Any(f => f.Severity == RuleQaSeverity.Warning);

            if (hasBlockingError)
            {
                blockingCount++;
            }
            else if (seg.IsOutdated)
            {
                outdatedCount++;
            }
            else
            {
                aiDraftCount++;
            }

            if (previewTake > 0 && previewItems.Count < previewTake)
            {
                var (label, status) = hasBlockingError
                    ? (flags.First(f => f.Severity == RuleQaSeverity.Error).Code.ToString(), "qa_error")
                    : hasWarning
                        ? ("Char Overflow", "needs_review")
                        : seg.IsOutdated
                            ? ("Outdated Delta", "needs_review")
                            : ("Symbol Verified", "approved");

                previewItems.Add(new ScopedLqaPreviewItemDto(
                    seg.StaticTextValueId.ToString("D"),
                    seg.ProjectId.ToString("D"),
                    seg.ProjectName,
                    slot,
                    seg.KeyIdentifier,
                    seg.LocaleCode,
                    label,
                    status));
            }
        }

        return new ScopedLqaSummaryResult(
            segments.Count,
            blockingCount,
            aiDraftCount,
            outdatedCount,
            previewItems,
            byProject);
    }

    private IReadOnlyList<RuleQaFlag> EvaluateCurrentFlags(LqaSegmentRecordDto seg)
    {
        var liveFlags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(
            seg.SourceText, seg.TargetText, seg.IsHtml, seg.MaxCharacterLimit));
        if (liveFlags.Count > 0)
        {
            return liveFlags;
        }

        if (!string.IsNullOrWhiteSpace(seg.RuleQaFlagsJson) && seg.RuleQaFlagsJson != "[]")
        {
            try
            {
                return JsonSerializer.Deserialize<RuleQaFlag[]>(seg.RuleQaFlagsJson, JsonOptions) ?? [];
            }
            catch (JsonException)
            {
            }
        }

        return [];
    }
}
