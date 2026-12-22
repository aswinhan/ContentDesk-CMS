namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ExcelRoundtripService
{
    private async Task<(int OverwrittenCount, int KeptDbCount)> ApplyConflictResolutionsAsync(
        ExcelImportBatch batch,
        List<ExcelImportConflict> conflicts,
        Dictionary<Guid, ExcelConflictResolution> decisionLookup,
        string? hotfixReason,
        Guid? actorId,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken)
    {
        if (conflicts.Count == 0)
        {
            return (0, 0);
        }

        var conflictKeyIds = conflicts.Select(c => c.StaticTextKeyId).Distinct().ToArray();
        var keys = await dbContext.StaticTextKeys
            .Where(k => conflictKeyIds.Contains(k.Id))
            .ToDictionaryAsync(k => k.Id, cancellationToken);
        var values = await dbContext.StaticTextValues
            .Where(v => conflictKeyIds.Contains(v.StaticTextKeyId))
            .ToListAsync(cancellationToken);

        var overwrittenCount = 0;
        var keptDbCount = 0;

        foreach (var conflict in conflicts)
        {
            var resolution = decisionLookup.GetValueOrDefault(conflict.Id, ExcelConflictResolution.KeepDb);
            conflict.Resolve(resolution);

            if (resolution != ExcelConflictResolution.OverwriteExcel)
            {
                keptDbCount++;
                continue;
            }

            overwrittenCount++;
            var key = keys[conflict.StaticTextKeyId];
            var keyValues = values.Where(v => v.StaticTextKeyId == conflict.StaticTextKeyId).ToList();
            var targetValue = keyValues.FirstOrDefault(v => string.Equals(v.LocaleCode, conflict.LocaleCode, StringComparison.OrdinalIgnoreCase));
            var isHtml = key.FormatMode == ContentFormatMode.SanitizedHtml;

            if (string.Equals(conflict.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))
            {
                var extracted = ruleQaService.ExtractProtectedTokens(conflict.UploadedExcelValue, isHtml);
                key.UpdateMetadataAndSourceHash(
                    key.ContextNotes, key.MaxCharacterLimit, key.FormatMode,
                    JsonSerializer.Serialize(extracted.Tokens, JsonOptions), conflict.UploadedExcelValue, utcNow);

                targetValue?.UpdateTranslation(
                    conflict.UploadedExcelValue, TranslationStatus.Published, 100, "[]", isOutdated: false, actorId, utcNow);

                foreach (var nonEn in keyValues.Where(v => !string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase)))
                {
                    var flags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(conflict.UploadedExcelValue, nonEn.ValueText, isHtml, key.MaxCharacterLimit));
                    nonEn.MarkOutdated(JsonSerializer.Serialize(flags, JsonOptions), utcNow);
                }
            }
            else if (targetValue is not null)
            {
                var enUsSource = keyValues.FirstOrDefault(v => v.LocaleCode == "en-US")?.ValueText ?? string.Empty;
                var flags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(enUsSource, conflict.UploadedExcelValue, isHtml, key.MaxCharacterLimit));
                targetValue.UpdateTranslation(
                    conflict.UploadedExcelValue, TranslationStatus.NeedsReview, null,
                    JsonSerializer.Serialize(flags, JsonOptions), isOutdated: false, actorId, utcNow);
            }

            if (targetValue is not null)
            {
                dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                    Guid.NewGuid(), targetValue.Id, targetValue.Version, conflict.UploadedExcelValue,
                    targetValue.Status, actorId, RevisionActorType.Human,
                    hotfixReason ?? $"Excel overwrite ({batch.FileName})", utcNow));
            }
        }

        return (overwrittenCount, keptDbCount);
    }
}
