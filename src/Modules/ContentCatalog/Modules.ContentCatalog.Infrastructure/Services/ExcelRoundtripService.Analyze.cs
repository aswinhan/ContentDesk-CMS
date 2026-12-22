namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ExcelRoundtripService
{
    public async Task<Result<ExcelAnalyzeResponseDto>> AnalyzeUploadAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string fileName,
        Stream fileStream,
        long fileSizeBytes,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, null, enforceHotfixGuard: false, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<ExcelAnalyzeResponseDto>(scopeResult.Error);
        }

        var parsedResult = ExcelWorkbookHelper.ParseSpreadsheet(fileName, fileStream, fileSizeBytes);
        if (parsedResult.IsFailure)
        {
            return Result.Failure<ExcelAnalyzeResponseDto>(parsedResult.Error);
        }

        var existingList = await LoadExistingDbKeysListAsync(containerId, cancellationToken);
        var existingMap = existingList.ToDictionary(k => k.KeyIdentifier, StringComparer.OrdinalIgnoreCase);

        var isTranslator = string.Equals(currentUserContext.RoleCode, RoleCode.Translator, StringComparison.OrdinalIgnoreCase);
        var diffResult = AdditiveExcelDiffEngine.ComputeDiff(parsedResult.Value, existingMap, isTranslator);
        if (diffResult.IsFailure)
        {
            return Result.Failure<ExcelAnalyzeResponseDto>(diffResult.Error);
        }

        var diff = diffResult.Value;
        var utcNow = guardHelper.UtcNow;
        var batchId = Guid.NewGuid();
        var batch = ExcelImportBatch.Create(
            batchId, projectId, environmentId, containerId, fileName,
            diff.NewKeys.Count, diff.SkippedCount, diff.Conflicts.Count,
            currentUserContext.UserId ?? Guid.Empty, utcNow);

        dbContext.ExcelImportBatches.Add(batch);

        var conflictEntities = diff.Conflicts
            .Select(c => ExcelImportConflict.Create(
                Guid.NewGuid(), batchId, c.StaticTextKeyId, c.LocaleCode, c.ExistingDbValue, c.UploadedExcelValue))
            .ToList();

        dbContext.ExcelImportConflicts.AddRange(conflictEntities);
        await dbContext.SaveChangesAsync(cancellationToken);

        await hybridCache.SetAsync(
            StagedCacheKey(batchId),
            new StagedExcelImportPayload(diff.NewKeys, diff.NewTargetAdditions),
            new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(60), LocalCacheExpiration = TimeSpan.FromMinutes(1) },
            cancellationToken: cancellationToken);

        var conflictDtos = conflictEntities.Select((entity, idx) =>
        {
            var item = diff.Conflicts[idx];
            var extracted = ruleQaService.ExtractProtectedTokens(item.ExistingDbValue);
            return new ExcelConflictDto(
                entity.Id.ToString("D"), entity.StaticTextKeyId.ToString("D"), item.KeyIdentifier, entity.LocaleCode,
                "Current DB", "Uploaded Excel", entity.ExistingDbValue, entity.UploadedExcelValue,
                entity.ExistingDbValue, entity.UploadedExcelValue, entity.Resolution.ToString(),
                item.MaxLength, extracted.Tokens, "pending");
        }).ToArray();

        var sizeLabel = $"{Math.Max(0.1, fileSizeBytes / (1024.0 * 1024.0)):F1} MB";
        return Result.Success(new ExcelAnalyzeResponseDto(
            batchId.ToString("D"), batchId.ToString("D"), batch.FileName, sizeLabel,
            parsedResult.Value.Count, EnUsVerified: true, diff.NewKeys.Count, diff.SkippedCount,
            diff.Conflicts.Count, DeletedCount: 0,
            new ExcelBreakdownDto(diff.NewKeys.Count, diff.SkippedCount, diff.Conflicts.Count, 0),
            EstimatedCharsPerSegment: 70, conflictDtos));
    }
}
