namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ExcelRoundtripService
{
    public async Task<Result<ExcelCommitResponseDto>> CommitBatchAsync(
        Guid batchId,
        IReadOnlyList<ExcelCommitResolutionItem> resolutions,
        bool aiAutoTranslate,
        IReadOnlyList<string> selectedLocales,
        string? hotfixReason,
        CancellationToken cancellationToken = default)
    {
        var batch = await dbContext.ExcelImportBatches
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .FirstOrDefaultAsync(b => b.Id == batchId, cancellationToken);

        if (batch is null)
        {
            return Result.Failure<ExcelCommitResponseDto>(Error.NotFound("Excel.BatchNotFound", "Import batch was not found."));
        }

        if (!currentUserContext.HasScopeAccess(batch.ProjectId, batch.EnvironmentId))
        {
            return Result.Failure<ExcelCommitResponseDto>(Error.Forbidden("Auth.ScopeForbidden", "Import batch is outside your RBAC scope."));
        }

        if (batch.Status == ExcelImportBatchStatus.Committed)
        {
            return Result.Failure<ExcelCommitResponseDto>(Error.Conflict("Excel.BatchAlreadyCommitted", "This Excel import batch has already been committed."));
        }

        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            batch.ProjectId, batch.EnvironmentId, batch.ContainerId, hotfixReason, enforceHotfixGuard: true, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<ExcelCommitResponseDto>(scopeResult.Error);
        }

        var (project, environment, _, isActiveProd) = scopeResult.Value;
        var staged = await hybridCache.GetOrCreateAsync<StagedExcelImportPayload?>(
            StagedCacheKey(batchId),
            _ => ValueTask.FromResult<StagedExcelImportPayload?>(null),
            cancellationToken: cancellationToken);

        if (staged is null)
        {
            return Result.Failure<ExcelCommitResponseDto>(
                Error.Validation("Excel.BatchStagingExpired", "Staged Excel rows have expired. Please re-upload and analyze the spreadsheet."));
        }

        var utcNow = guardHelper.UtcNow;
        var actorId = currentUserContext.UserId;
        var decisionLookup = BuildDecisionLookup(resolutions);
        var conflicts = await dbContext.ExcelImportConflicts
            .Where(c => c.BatchId == batchId)
            .ToListAsync(cancellationToken);

        var (insertedKeyIds, keysNeedingBlankAi, overwrittenCount, keptDbCount) =
            await ExecuteCommitTransactionAsync(batch, staged, conflicts, decisionLookup, selectedLocales, hotfixReason, actorId, utcNow, cancellationToken);

        await hybridCache.RemoveAsync(StagedCacheKey(batchId), cancellationToken);
        await guardHelper.EvictScopeCacheAsync(batch.ProjectId, batch.EnvironmentId, batch.ContainerId, cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                actorId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, environment.Id, environment.Name, batch.ContainerId,
                isActiveProd ? "LIVE_HOTFIX" : "EXCEL_IMPORT_COMMITTED", batch.FileName,
                $"{batch.ConflictCount} conflict(s)",
                $"+{insertedKeyIds.Count} keys, {overwrittenCount} overwritten, {keptDbCount} kept DB, 0 deleted",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), hotfixReason),
            cancellationToken);

        await webhookPublisher.PublishEventAsync(
            new DeliveryWebhookEvent("import.completed", project.Id, environment.Id, batch.ContainerId,
                batch.FileName, $"Excel batch committed: +{insertedKeyIds.Count} new, {overwrittenCount} overwritten.", utcNow),
            cancellationToken);

        string? aiJobId = null;
        var aiQueuedSegments = 0;
        if (aiAutoTranslate && selectedLocales.Count > 0 && keysNeedingBlankAi.Count > 0)
        {
            var aiResult = await postImportAiQueue.EnqueueBlankTargetTranslationAsync(
                new PostImportAiQueueRequest(
                    batch.ProjectId, batch.EnvironmentId, batch.ContainerId, batch.Id,
                    keysNeedingBlankAi, selectedLocales, actorId),
                cancellationToken);
            aiJobId = aiResult.JobId;
            aiQueuedSegments = aiResult.QueuedSegments;
        }

        return Result.Success(new ExcelCommitResponseDto(
            batch.Id.ToString("D"),
            insertedKeyIds.Count,
            batch.SkippedCount,
            overwrittenCount,
            keptDbCount,
            DeletedCount: 0,
            aiJobId,
            aiQueuedSegments));
    }

    private static Dictionary<Guid, ExcelConflictResolution> BuildDecisionLookup(
        IReadOnlyList<ExcelCommitResolutionItem> resolutions)
    {
        var map = new Dictionary<Guid, ExcelConflictResolution>();
        foreach (var item in resolutions)
        {
            if (Guid.TryParse(item.Id, out var conflictId))
            {
                var decision = string.Equals(item.Decision, "overwrite", StringComparison.OrdinalIgnoreCase) ||
                               string.Equals(item.Decision, "OverwriteExcel", StringComparison.OrdinalIgnoreCase)
                    ? ExcelConflictResolution.OverwriteExcel
                    : ExcelConflictResolution.KeepDb;
                map[conflictId] = decision;
            }
        }

        return map;
    }
}
