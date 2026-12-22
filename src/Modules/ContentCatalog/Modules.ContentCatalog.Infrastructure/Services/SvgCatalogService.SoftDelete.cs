namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SvgCatalogService
{
    public async Task<Result> SoftDeleteSvgAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        string mandatoryReason,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(mandatoryReason))
        {
            return Result.Failure(Error.Validation("Catalog.MandatoryReasonRequired", "A mandatory reason is required to soft-delete an SVG key."));
        }

        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, mandatoryReason, enforceHotfixGuard: true, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure(scopeResult.Error);
        }

        var (project, environment, _, isActiveProd) = scopeResult.Value;
        var keyEntity = await dbContext.SvgImageKeys
            .FirstOrDefaultAsync(k => k.Id == keyId && k.ContainerId == containerId, cancellationToken);
        if (keyEntity is null)
        {
            return Result.Failure(Error.NotFound("Catalog.SvgKeyNotFound", "SVG key was not found."));
        }

        var variants = await dbContext.SvgImageVariants
            .Where(v => v.SvgImageKeyId == keyEntity.Id)
            .ToListAsync(cancellationToken);

        var utcNow = guardHelper.UtcNow;
        var actor = currentUserContext.Email ?? "system@in.abb.com";

        keyEntity.SoftDelete(actor, utcNow);
        foreach (var variant in variants)
        {
            variant.SoftDelete(actor, utcNow);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(projectId, environmentId, containerId, cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, actor, actor, AuditActorType.Human,
                project.Id, project.Name, environment.Id, environment.Name, containerId,
                isActiveProd ? "LIVE_HOTFIX" : "SVG_SOFT_DELETED",
                keyEntity.KeyIdentifier, "Active SVG", $"Soft-deleted ({mandatoryReason.Trim()})",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), mandatoryReason.Trim()),
            cancellationToken);

        return Result.Success();
    }
}
