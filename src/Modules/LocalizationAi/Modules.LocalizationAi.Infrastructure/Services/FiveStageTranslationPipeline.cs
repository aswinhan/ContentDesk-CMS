namespace Modules.LocalizationAi.Infrastructure.Services;

public sealed record TranslatedSegmentDraft(
    string KeyIdentifier,
    string MaskedTranslation,
    byte AiConfidenceScore,
    string? CritiqueReason);

public sealed record TranslationBatchLlmResponse(
    IReadOnlyList<TranslatedSegmentDraft> Segments);

public sealed record BatchAiJobMessage(
    string JobId,
    Guid ProjectId,
    string ProjectName,
    Guid EnvironmentId,
    string EnvironmentName,
    Guid ContainerId,
    string ContainerSlug,
    IReadOnlyList<Guid>? KeyIds,
    IReadOnlyList<string> TargetLocales,
    string Tone,
    bool OverwriteExisting,
    Guid? RequestedByUserId,
    string? RequestedByEmail,
    string? HotfixReason,
    string CorrelationId);

internal sealed partial class FiveStageTranslationPipeline(
    LocalizationAiDbContext dbContext,
    ICentralAiClientFactory aiClientFactory,
    GlossaryCacheService glossaryCache,
    IDeterministicRuleQaService ruleQaService,
    IContentCatalogAiApi catalogAiApi,
    IActivityAuditPublicApi auditApi,
    IAsyncJobTracker jobTracker)
{
    private const int BatchSize = 18;
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task ExecuteAsync(BatchAiJobMessage message, CancellationToken cancellationToken)
    {
        await jobTracker.UpdateProgressAsync(
            message.JobId, 10, $"Loading en-US source keys for {message.ContainerSlug}...", AsyncJobState.Running, cancellationToken);

        var sourceKeys = await catalogAiApi.GetBatchAiSourceKeysAsync(
            message.ProjectId, message.EnvironmentId, message.ContainerId, message.KeyIds, cancellationToken);

        if (sourceKeys.Count == 0 || message.TargetLocales.Count == 0)
        {
            await jobTracker.MarkCompletedAsync(message.JobId, "No eligible segments required AI translation.", cancellationToken);
            return;
        }

        var draftWrites = new List<AiTranslationDraftWriteItem>();
        var totalLocales = message.TargetLocales.Count;
        var tmReuseCount = 0;

        for (var localeIdx = 0; localeIdx < totalLocales; localeIdx++)
        {
            var targetLocale = message.TargetLocales[localeIdx].Trim();
            if (string.IsNullOrWhiteSpace(targetLocale) || string.Equals(targetLocale, "en-US", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var eligibleKeys = sourceKeys.Where(k =>
                message.OverwriteExisting ||
                !k.ExistingTargetStatuses.TryGetValue(targetLocale, out var existingStatus) ||
                string.Equals(existingStatus, "Missing", StringComparison.OrdinalIgnoreCase)).ToList();

            if (eligibleKeys.Count == 0)
            {
                continue;
            }

            var pct = 15 + (int)Math.Round(70.0 * (localeIdx + 1) / Math.Max(1, totalLocales));
            await jobTracker.UpdateProgressAsync(
                message.JobId, pct,
                $"Translating {eligibleKeys.Count} segment(s) into {targetLocale} (TM + Aho-Corasick + Symbol Lock)...",
                AsyncJobState.Running, cancellationToken);

            var matcher = await glossaryCache.GetMatcherAsync(message.ProjectId, targetLocale, cancellationToken);
            var (tmHits, llmCandidates) = await RunStage1And2Async(message.ProjectId, targetLocale, eligibleKeys, matcher, cancellationToken);
            tmReuseCount += tmHits.Count;

            foreach (var tmHit in tmHits)
            {
                draftWrites.Add(EvaluateStage5(tmHit.Key, targetLocale, tmHit.TargetText, 100, tmHit.Glossary));
            }

            if (llmCandidates.Count > 0)
            {
                var translated = await RunStage4BatchesAsync(llmCandidates, targetLocale, message.Tone, cancellationToken);
                foreach (var item in translated)
                {
                    draftWrites.Add(EvaluateStage5(item.Candidate.Key, targetLocale, item.UnmaskedText, item.Confidence, item.Candidate.Glossary));
                }
            }
        }

        await jobTracker.UpdateProgressAsync(
            message.JobId, 92, $"Persisting {draftWrites.Count} draft(s) to LQA Review Queue...", AsyncJobState.Running, cancellationToken);

        var writeResult = await catalogAiApi.UpsertAiTranslationDraftsAsync(draftWrites, message.RequestedByUserId, cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                message.RequestedByUserId,
                message.RequestedByEmail ?? "ai-engine@contentdesk.local",
                "AI Localization Engine",
                AuditActorType.AiEngine,
                message.ProjectId,
                message.ProjectName,
                message.EnvironmentId,
                message.EnvironmentName,
                message.ContainerId,
                "AI_BATCH_TRANSLATED",
                message.ContainerSlug,
                $"{sourceKeys.Count} keys × {message.TargetLocales.Count} locales",
                $"{writeResult.WrittenCount} segments ({tmReuseCount} TM $0 hits, {writeResult.AiDraftCount} AiDraft, {writeResult.NeedsReviewCount} NeedsReview)",
                message.CorrelationId,
                message.HotfixReason),
            cancellationToken);

        await jobTracker.MarkCompletedAsync(
            message.JobId,
            $"Completed {writeResult.WrittenCount} segments ({tmReuseCount} TM reuse, {writeResult.NeedsReviewCount} flagged for LQA).",
            cancellationToken);
    }

    private sealed record TmCandidateHit(AiSourceKeyDto Key, string TargetText, GlossaryMatchSummary Glossary);
    private sealed record PreparedLlmSegment(AiSourceKeyDto Key, GlossaryMatchSummary Glossary, MaskedSegmentResult Masked);
    private sealed record LlmCompletedSegment(PreparedLlmSegment Candidate, string UnmaskedText, byte Confidence);
}
