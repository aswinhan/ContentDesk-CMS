namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class StaticTextCatalogService
{
    public async Task<Result> SoftDeleteStaticTextAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        string mandatoryReason,
        CancellationToken cancellationToken = default)
    {
        var batchResult = await SoftDeleteBatchAsync(projectId, environmentId, containerId, [keyId], mandatoryReason, cancellationToken);
        return batchResult.IsSuccess ? Result.Success() : Result.Failure(batchResult.Error);
    }

    public async Task<Result<SoftDeleteBatchResultDto>> SoftDeleteBatchAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        IReadOnlyList<Guid> keyIds,
        string mandatoryReason,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(mandatoryReason))
        {
            return Result.Failure<SoftDeleteBatchResultDto>(
                Error.Validation("Catalog.MandatoryReasonRequired", "A mandatory reason is required to soft-delete StaticText keys."));
        }

        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, mandatoryReason, enforceHotfixGuard: true, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<SoftDeleteBatchResultDto>(scopeResult.Error);
        }

        var (project, environment, _, isActiveProd) = scopeResult.Value;
        var distinctIds = keyIds.Distinct().ToArray();
        var keys = await dbContext.StaticTextKeys
            .Where(k => k.ContainerId == containerId && distinctIds.Contains(k.Id))
            .ToListAsync(cancellationToken);

        if (keys.Count == 0)
        {
            return Result.Failure<SoftDeleteBatchResultDto>(
                Error.NotFound("Catalog.StaticTextKeyNotFound", "StaticText key was not found."));
        }

        var foundKeyIds = keys.Select(k => k.Id).ToArray();
        var values = await dbContext.StaticTextValues
            .Where(v => foundKeyIds.Contains(v.StaticTextKeyId))
            .ToListAsync(cancellationToken);

        var utcNow = guardHelper.UtcNow;
        var actor = currentUserContext.Email ?? "system@in.abb.com";

        foreach (var key in keys)
        {
            key.SoftDelete(actor, utcNow);
        }

        foreach (var val in values)
        {
            val.SoftDelete(actor, utcNow);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(projectId, environmentId, containerId, cancellationToken);

        var targetKeysLabel = string.Join(", ", keys.Select(k => k.KeyIdentifier));
        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, actor, actor, AuditActorType.Human,
                project.Id, project.Name, environment.Id, environment.Name, containerId,
                isActiveProd ? "LIVE_HOTFIX" : "STATICTEXT_SOFT_DELETED",
                targetKeysLabel,
                $"{keys.Count} active key(s)",
                $"Soft-deleted ({mandatoryReason.Trim()})",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                mandatoryReason.Trim()),
            cancellationToken);

        return Result.Success(new SoftDeleteBatchResultDto(
            keys.Select(k => k.Id.ToString("D")).ToArray(),
            audit.CurrentHash));
    }
}
