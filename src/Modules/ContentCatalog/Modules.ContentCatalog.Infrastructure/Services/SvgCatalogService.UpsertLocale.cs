namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SvgCatalogService
{
    public async Task<Result<SvgMutationResponseDto>> UpsertLocaleSvgAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        string localeCode,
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
            return Result.Failure<SvgMutationResponseDto>(scopeResult.Error);
        }

        var (project, environment, _, isActiveProd) = scopeResult.Value;
        var keyEntity = await dbContext.SvgImageKeys
            .FirstOrDefaultAsync(k => k.Id == keyId && k.ContainerId == containerId, cancellationToken);
        if (keyEntity is null)
        {
            return Result.Failure<SvgMutationResponseDto>(Error.NotFound("Catalog.SvgKeyNotFound", "SVG key was not found."));
        }

        var sanitizedResult = SvgSanitizerService.ValidateAndSanitize(rawSvgXml, fileName, contentType);
        if (sanitizedResult.IsFailure)
        {
            return Result.Failure<SvgMutationResponseDto>(sanitizedResult.Error);
        }

        var variants = await dbContext.SvgImageVariants
            .Where(v => v.SvgImageKeyId == keyEntity.Id)
            .ToListAsync(cancellationToken);

        var normalizedLocale = localeCode.Trim();
        var utcNow = guardHelper.UtcNow;
        var uploaderId = currentUserContext.UserId ?? Guid.Empty;
        var existing = variants.FirstOrDefault(v => string.Equals(v.LocaleCode, normalizedLocale, StringComparison.OrdinalIgnoreCase));
        var previousHash = existing?.Sha256Checksum ?? "en-US fallback";

        if (existing is null)
        {
            existing = SvgImageVariant.Create(
                Guid.NewGuid(), keyEntity.Id, projectId, environmentId, normalizedLocale,
                sanitizedResult.Value.SanitizedXml, sanitizedResult.Value.Sha256Checksum,
                sanitizedResult.Value.ByteSize, fileName, uploaderId, utcNow);
            dbContext.SvgImageVariants.Add(existing);
            variants.Add(existing);
        }
        else
        {
            existing.ReplaceContent(
                sanitizedResult.Value.SanitizedXml, sanitizedResult.Value.Sha256Checksum,
                sanitizedResult.Value.ByteSize, fileName, uploaderId, utcNow);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(projectId, environmentId, containerId, cancellationToken);

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, environment.Id, environment.Name, containerId,
                isActiveProd ? "LIVE_HOTFIX" : "SVG_LOCALE_UPLOADED",
                $"{keyEntity.KeyIdentifier} [{normalizedLocale}]", previousHash,
                sanitizedResult.Value.Sha256Checksum,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), mandatoryReason),
            cancellationToken);

        if (isActiveProd)
        {
            await webhookPublisher.PublishEventAsync(
                new DeliveryWebhookEvent("hotfix.applied", project.Id, environment.Id, containerId,
                    keyEntity.KeyIdentifier, $"Uploaded {normalizedLocale} SVG on Active Production.", utcNow),
                cancellationToken);
        }

        var targetLocales = await GetProjectTargetLocalesAsync(project.LocaleCount, cancellationToken);
        return Result.Success(new SvgMutationResponseDto(
            MapToDto(keyEntity, variants, targetLocales, utcNow.AddDays(-7)),
            audit.CurrentHash));
    }
}
