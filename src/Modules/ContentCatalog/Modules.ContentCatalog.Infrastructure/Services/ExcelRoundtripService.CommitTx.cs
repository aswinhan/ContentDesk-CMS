namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ExcelRoundtripService
{
    private async Task<(List<Guid> InsertedKeyIds, List<Guid> KeysNeedingBlankAi, int OverwrittenCount, int KeptDbCount)> ExecuteCommitTransactionAsync(
        ExcelImportBatch batch,
        StagedExcelImportPayload staged,
        List<ExcelImportConflict> conflicts,
        Dictionary<Guid, ExcelConflictResolution> decisionLookup,
        IReadOnlyList<string> selectedLocales,
        string? hotfixReason,
        Guid? actorId,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var insertedKeyIds = new List<Guid>(staged.NewKeys.Count);
        var keysNeedingBlankAi = new List<Guid>();

        foreach (var newRow in staged.NewKeys)
        {
            var extracted = ruleQaService.ExtractProtectedTokens(newRow.EnUsValue);
            var keyEntity = StaticTextKey.Create(
                Guid.NewGuid(), batch.ProjectId, batch.EnvironmentId, batch.ContainerId,
                newRow.KeyIdentifier, null, 120, ContentFormatMode.PlainText,
                JsonSerializer.Serialize(extracted.Tokens, JsonOptions), newRow.EnUsValue, utcNow);

            dbContext.StaticTextKeys.Add(keyEntity);
            insertedKeyIds.Add(keyEntity.Id);

            var enUsValue = StaticTextValue.Create(
                Guid.NewGuid(), keyEntity.Id, batch.ProjectId, batch.EnvironmentId,
                "en-US", newRow.EnUsValue, TranslationStatus.Published, 100, "[]", actorId, utcNow);
            dbContext.StaticTextValues.Add(enUsValue);
            dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                Guid.NewGuid(), enUsValue.Id, 1, newRow.EnUsValue, TranslationStatus.Published,
                actorId, RevisionActorType.Human, hotfixReason ?? $"Excel batch {batch.FileName}", utcNow));

            foreach (var (locale, targetText) in newRow.TargetTranslations)
            {
                var qaFlags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(newRow.EnUsValue, targetText, false, 120));
                var targetVal = StaticTextValue.Create(
                    Guid.NewGuid(), keyEntity.Id, batch.ProjectId, batch.EnvironmentId,
                    locale, targetText, TranslationStatus.NeedsReview, null,
                    JsonSerializer.Serialize(qaFlags, JsonOptions), actorId, utcNow);
                dbContext.StaticTextValues.Add(targetVal);
                dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                    Guid.NewGuid(), targetVal.Id, 1, targetText, TranslationStatus.NeedsReview,
                    actorId, RevisionActorType.Human, hotfixReason ?? $"Excel batch {batch.FileName}", utcNow));
            }

            if (selectedLocales.Any(loc => !newRow.TargetTranslations.Keys.Contains(loc, StringComparer.OrdinalIgnoreCase)))
            {
                keysNeedingBlankAi.Add(keyEntity.Id);
            }
        }

        await ApplyTargetAdditionsAsync(batch, staged.NewTargetAdditions, hotfixReason, actorId, utcNow, cancellationToken);
        var (overwrittenCount, keptDbCount) = await ApplyConflictResolutionsAsync(
            batch, conflicts, decisionLookup, hotfixReason, actorId, utcNow, cancellationToken);

        batch.MarkCommitted(insertedKeyIds.Count);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return (insertedKeyIds, keysNeedingBlankAi, overwrittenCount, keptDbCount);
    }

    private async Task ApplyTargetAdditionsAsync(
        ExcelImportBatch batch,
        IReadOnlyList<StagedTargetAddition> additions,
        string? hotfixReason,
        Guid? actorId,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken)
    {
        if (additions.Count == 0)
        {
            return;
        }

        var keyIds = additions.Select(a => a.StaticTextKeyId).Distinct().ToArray();
        var keys = await dbContext.StaticTextKeys.AsNoTracking()
            .Where(k => keyIds.Contains(k.Id))
            .ToDictionaryAsync(k => k.Id, cancellationToken);
        var enUsValues = await dbContext.StaticTextValues.AsNoTracking()
            .Where(v => keyIds.Contains(v.StaticTextKeyId) && v.LocaleCode == "en-US")
            .ToDictionaryAsync(v => v.StaticTextKeyId, v => v.ValueText, cancellationToken);

        foreach (var addition in additions)
        {
            var key = keys.GetValueOrDefault(addition.StaticTextKeyId);
            var sourceText = enUsValues.GetValueOrDefault(addition.StaticTextKeyId, string.Empty);
            var qaFlags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(
                sourceText, addition.ValueText, key?.FormatMode == ContentFormatMode.SanitizedHtml, key?.MaxCharacterLimit));

            var val = StaticTextValue.Create(
                Guid.NewGuid(), addition.StaticTextKeyId, batch.ProjectId, batch.EnvironmentId,
                addition.LocaleCode, addition.ValueText, TranslationStatus.NeedsReview, null,
                JsonSerializer.Serialize(qaFlags, JsonOptions), actorId, utcNow);
            dbContext.StaticTextValues.Add(val);
            dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                Guid.NewGuid(), val.Id, 1, addition.ValueText, TranslationStatus.NeedsReview,
                actorId, RevisionActorType.Human, hotfixReason ?? $"Excel batch {batch.FileName}", utcNow));
        }
    }
}
