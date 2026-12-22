namespace Modules.ContentCatalog.Infrastructure.Services;

public sealed record ParsedExcelRow(
    string KeyIdentifier,
    string EnUsValue,
    IReadOnlyDictionary<string, string> TargetTranslations);

public sealed record ExistingExcelValueInfo(string ValueText, byte[] ValueHash);

public sealed record ExistingExcelDbKey(
    Guid KeyId,
    string KeyIdentifier,
    int? MaxCharacterLimit,
    ContentFormatMode FormatMode,
    IReadOnlyDictionary<string, ExistingExcelValueInfo> Values);

public sealed record StagedNewExcelRow(
    string KeyIdentifier,
    string EnUsValue,
    IReadOnlyDictionary<string, string> TargetTranslations);

public sealed record StagedTargetAddition(
    Guid StaticTextKeyId,
    string KeyIdentifier,
    string LocaleCode,
    string ValueText);

public sealed record DiffConflictItem(
    Guid StaticTextKeyId,
    string KeyIdentifier,
    string LocaleCode,
    string ExistingDbValue,
    string UploadedExcelValue,
    int MaxLength);

public sealed record AdditiveExcelDiffResult(
    IReadOnlyList<StagedNewExcelRow> NewKeys,
    IReadOnlyList<StagedTargetAddition> NewTargetAdditions,
    IReadOnlyList<DiffConflictItem> Conflicts,
    int SkippedCount,
    int DeletedCount);

public sealed class AdditiveExcelDiffEngine
{
    public static Result<AdditiveExcelDiffResult> ComputeDiff(
        IReadOnlyList<ParsedExcelRow> rows,
        IReadOnlyDictionary<string, ExistingExcelDbKey> existingDbKeys,
        bool isTranslatorRole)
    {
        ArgumentNullException.ThrowIfNull(rows);
        ArgumentNullException.ThrowIfNull(existingDbKeys);

        var seenKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var newKeys = new List<StagedNewExcelRow>();
        var newTargetAdditions = new List<StagedTargetAddition>();
        var conflicts = new List<DiffConflictItem>();
        var skippedCount = 0;

        foreach (var row in rows)
        {
            var key = (row.KeyIdentifier ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(key))
            {
                return Result.Failure<AdditiveExcelDiffResult>(
                    Error.Validation("Excel.EmptyKey", "Spreadsheet contains a row with an empty Key identifier."));
            }

            if (!seenKeys.Add(key))
            {
                return Result.Failure<AdditiveExcelDiffResult>(
                    Error.Validation("Excel.DuplicateKey", $"Duplicate Key identifier '{key}' detected in uploaded spreadsheet."));
            }

            if (!existingDbKeys.TryGetValue(key, out var dbKey))
            {
                if (string.IsNullOrWhiteSpace(row.EnUsValue))
                {
                    return Result.Failure<AdditiveExcelDiffResult>(
                        Error.Validation("Excel.MissingEnUs", $"New key '{key}' must provide a non-empty en-US / en_US source value."));
                }

                var cleanTargets = row.TargetTranslations
                    .Where(kvp => !string.IsNullOrWhiteSpace(kvp.Value))
                    .ToDictionary(kvp => kvp.Key, kvp => kvp.Value, StringComparer.OrdinalIgnoreCase);

                newKeys.Add(new StagedNewExcelRow(key, row.EnUsValue, cleanTargets));
                continue;
            }

            if (!string.IsNullOrWhiteSpace(row.EnUsValue) &&
                dbKey.Values.TryGetValue("en-US", out var dbEnUs))
            {
                var incomingEnHash = CatalogHashHelper.ComputeSha256Bytes(row.EnUsValue);
                if (dbEnUs.ValueHash.AsSpan().SequenceEqual(incomingEnHash))
                {
                    skippedCount++;
                }
                else if (isTranslatorRole)
                {
                    return Result.Failure<AdditiveExcelDiffResult>(
                        Error.Forbidden("Excel.TranslatorEnUsLocked", $"Translator role cannot overwrite existing en-US value for '{dbKey.KeyIdentifier}'."));
                }
                else
                {
                    conflicts.Add(new DiffConflictItem(
                        dbKey.KeyId, dbKey.KeyIdentifier, "en-US", dbEnUs.ValueText, row.EnUsValue, dbKey.MaxCharacterLimit ?? 75));
                }
            }

            foreach (var (locale, incomingRaw) in row.TargetTranslations)
            {
                if (string.Equals(locale, "en-US", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var hasDbValue = dbKey.Values.TryGetValue(locale, out var dbTarget) &&
                                 !string.IsNullOrWhiteSpace(dbTarget.ValueText);

                if (string.IsNullOrWhiteSpace(incomingRaw))
                {
                    if (hasDbValue)
                    {
                        skippedCount++;
                    }

                    continue;
                }

                if (!hasDbValue)
                {
                    newTargetAdditions.Add(new StagedTargetAddition(dbKey.KeyId, dbKey.KeyIdentifier, locale, incomingRaw));
                    continue;
                }

                var incomingHash = CatalogHashHelper.ComputeSha256Bytes(incomingRaw);
                if (dbTarget!.ValueHash.AsSpan().SequenceEqual(incomingHash))
                {
                    skippedCount++;
                }
                else
                {
                    conflicts.Add(new DiffConflictItem(
                        dbKey.KeyId, dbKey.KeyIdentifier, locale, dbTarget.ValueText, incomingRaw, dbKey.MaxCharacterLimit ?? 75));
                }
            }
        }

        return Result.Success(new AdditiveExcelDiffResult(newKeys, newTargetAdditions, conflicts, skippedCount, DeletedCount: 0));
    }
}
