namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SvgCatalogService
{
    public async Task<Result<SvgAssetDto>> CreateSvgAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string keyPath,
        string? title,
        string rawSvgXml,
        string fileName,
        string? contentType,
        string? mandatoryReason,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, mandatoryReason, enforceHotfixGuard: true, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<SvgAssetDto>(scopeResult.Error);
        }

        var (project, environment, _, isActiveProd) = scopeResult.Value;
        var keyIdentifier = keyPath.Trim();

        var duplicateExists = await dbContext.SvgImageKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(k => k.ContainerId == containerId && k.KeyIdentifier == keyIdentifier, cancellationToken);

        if (duplicateExists)
        {
            return Result.Failure<SvgAssetDto>(
                Error.Conflict("Catalog.DuplicateSvgKey", $"SVG key '{keyIdentifier}' already exists in this container."));
        }

        var sanitizedResult = SvgSanitizerService.ValidateAndSanitize(rawSvgXml, fileName, contentType);
        if (sanitizedResult.IsFailure)
        {
            return Result.Failure<SvgAssetDto>(sanitizedResult.Error);
        }

        var utcNow = guardHelper.UtcNow;
        var uploaderId = currentUserContext.UserId ?? Guid.Empty;
        var keyEntity = SvgImageKey.Create(
            Guid.NewGuid(), projectId, environmentId, containerId, keyIdentifier, title ?? keyIdentifier, utcNow);

        var enUsVariant = SvgImageVariant.Create(
            Guid.NewGuid(), keyEntity.Id, projectId, environmentId, "en-US",
            sanitizedResult.Value.SanitizedXml, sanitizedResult.Value.Sha256Checksum,
            sanitizedResult.Value.ByteSize, fileName, uploaderId, utcNow);

        dbContext.SvgImageKeys.Add(keyEntity);
        dbContext.SvgImageVariants.Add(enUsVariant);
        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(projectId, environmentId, containerId, cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, environment.Id, environment.Name, containerId,
                isActiveProd ? "LIVE_HOTFIX" : "SVG_CREATED", keyIdentifier, "None",
                $"SHA-256 {sanitizedResult.Value.Sha256Checksum[..12]}",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), mandatoryReason),
            cancellationToken);

        if (isActiveProd)
        {
            await webhookPublisher.PublishEventAsync(
                new DeliveryWebhookEvent("hotfix.applied", project.Id, environment.Id, containerId,
                    keyIdentifier, $"Created SVG '{keyIdentifier}' on Active Production.", utcNow),
                cancellationToken);
        }

        var targetLocales = await GetProjectTargetLocalesAsync(project.LocaleCount, cancellationToken);
        return Result.Success(MapToDto(keyEntity, [enUsVariant], targetLocales, utcNow.AddDays(-7)));
    }
}
