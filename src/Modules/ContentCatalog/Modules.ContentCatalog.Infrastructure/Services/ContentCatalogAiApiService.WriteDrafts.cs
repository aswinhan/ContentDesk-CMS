namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ContentCatalogAiApiService
{
    public async Task<AiTranslationDraftWriteResult> UpsertAiTranslationDraftsAsync(
        IReadOnlyList<AiTranslationDraftWriteItem> items,
        Guid? actorUserId,
        CancellationToken cancellationToken = default)
    {
        if (items.Count == 0)
        {
            return new AiTranslationDraftWriteResult(0, 0, 0);
        }

        var utcNow = timeProvider.GetUtcNow();
        var keyIds = items.Select(i => i.StaticTextKeyId).Distinct().ToArray();

        var existingValues = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .Where(v => keyIds.Contains(v.StaticTextKeyId))
            .ToListAsync(cancellationToken);

        var lookup = existingValues.ToDictionary(
            v => (v.StaticTextKeyId, v.LocaleCode.ToUpperInvariant()),
            v => v);

        var aiDraftCount = 0;
        var needsReviewCount = 0;

        foreach (var item in items)
        {
            if (string.Equals(item.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var targetStatus = item.HasAnyQaFlag ? TranslationStatus.NeedsReview : TranslationStatus.AiDraft;
            if (targetStatus == TranslationStatus.NeedsReview)
            {
                needsReviewCount++;
            }
            else
            {
                aiDraftCount++;
            }

            var lookupKey = (item.StaticTextKeyId, item.LocaleCode.Trim().ToUpperInvariant());
            if (lookup.TryGetValue(lookupKey, out var existing))
            {
                existing.UpdateTranslation(
                    item.TranslatedText, targetStatus, item.ConfidenceScore,
                    item.RuleQaFlagsJson, isOutdated: false, actorUserId, utcNow);

                dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                    Guid.NewGuid(), existing.Id, existing.Version, item.TranslatedText, targetStatus,
                    actorUserId, RevisionActorType.AiEngine, "Batch AI translation draft", utcNow));
            }
            else
            {
                var created = StaticTextValue.Create(
                    Guid.NewGuid(), item.StaticTextKeyId, item.ProjectId, item.EnvironmentId,
                    item.LocaleCode.Trim(), item.TranslatedText, targetStatus, item.ConfidenceScore,
                    item.RuleQaFlagsJson, actorUserId, utcNow);

                dbContext.StaticTextValues.Add(created);
                lookup[lookupKey] = created;

                dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                    Guid.NewGuid(), created.Id, 1, item.TranslatedText, targetStatus,
                    actorUserId, RevisionActorType.AiEngine, "Batch AI translation draft", utcNow));
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        foreach (var scope in items.Select(i => (i.ProjectId, i.EnvironmentId, i.ContainerId)).Distinct())
        {
            await guardHelper.EvictScopeCacheAsync(scope.ProjectId, scope.EnvironmentId, scope.ContainerId, cancellationToken);
        }

        return new AiTranslationDraftWriteResult(aiDraftCount + needsReviewCount, aiDraftCount, needsReviewCount);
    }
}
