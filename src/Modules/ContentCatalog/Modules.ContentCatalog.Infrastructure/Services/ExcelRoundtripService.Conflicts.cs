namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ExcelRoundtripService
{
    public async Task<Result<ExcelBatchConflictsResponseDto>> GetBatchConflictsAsync(
        Guid batchId,
        CancellationToken cancellationToken = default)
    {
        var batch = await dbContext.ExcelImportBatches
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.Id == batchId, cancellationToken);

        if (batch is null)
        {
            return Result.Failure<ExcelBatchConflictsResponseDto>(Error.NotFound("Excel.BatchNotFound", "Import batch was not found."));
        }

        if (!currentUserContext.HasScopeAccess(batch.ProjectId, batch.EnvironmentId))
        {
            return Result.Failure<ExcelBatchConflictsResponseDto>(Error.Forbidden("Auth.ScopeForbidden", "Import batch is outside your RBAC scope."));
        }

        var conflicts = await dbContext.ExcelImportConflicts.AsNoTracking()
            .Where(c => c.BatchId == batchId)
            .ToListAsync(cancellationToken);

        var keyIds = conflicts.Select(c => c.StaticTextKeyId).Distinct().ToArray();
        var keys = keyIds.Length == 0
            ? new Dictionary<Guid, StaticTextKey>()
            : await dbContext.StaticTextKeys.AsNoTracking()
                .Where(k => keyIds.Contains(k.Id))
                .ToDictionaryAsync(k => k.Id, cancellationToken);

        var dtos = conflicts.Select(c =>
        {
            var key = keys.GetValueOrDefault(c.StaticTextKeyId);
            var extracted = ruleQaService.ExtractProtectedTokens(c.ExistingDbValue);
            return new ExcelConflictDto(
                c.Id.ToString("D"), c.StaticTextKeyId.ToString("D"), key?.KeyIdentifier ?? c.StaticTextKeyId.ToString("D"),
                c.LocaleCode, "Current DB", "Uploaded Excel", c.ExistingDbValue, c.UploadedExcelValue,
                c.ExistingDbValue, c.UploadedExcelValue, c.Resolution.ToString(), key?.MaxCharacterLimit ?? 75,
                extracted.Tokens,
                c.Resolution == ExcelConflictResolution.OverwriteExcel ? "overwrite"
                    : c.Resolution == ExcelConflictResolution.KeepDb ? "keep_db" : "pending");
        }).ToArray();

        return Result.Success(new ExcelBatchConflictsResponseDto(
            batch.Id.ToString("D"), batch.FileName, batch.Status.ToString(),
            batch.InsertedCount, batch.SkippedCount, batch.ConflictCount, batch.DeletedCount, dtos));
    }
}
