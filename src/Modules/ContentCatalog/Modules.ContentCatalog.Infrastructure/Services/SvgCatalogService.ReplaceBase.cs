namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SvgCatalogService
{
    public async Task<Result<SvgMutationResponseDto>> ReplaceBaseSvgAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        string? title,
        string? rawSvgXml,
        string? fileName,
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

        var variants = await dbContext.SvgImageVariants
            .Where(v => v.SvgImageKeyId == keyEntity.Id)
            .ToListAsync(cancellationToken);

        var utcNow = guardHelper.UtcNow;
        if (title is not null)
        {
            keyEntity.UpdateDescription(title, utcNow);
        }

        var enUsVariant = variants.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase));
        var previousHash = enUsVariant?.Sha256Checksum ?? "None";

        if (!string.IsNullOrWhiteSpace(rawSvgXml))
        {
            var sanitizedResult = SvgSanitizerService.ValidateAndSanitize(rawSvgXml, fileName ?? "en-US.svg", contentType);
            if (sanitizedResult.IsFailure)
            {
                return Result.Failure<SvgMutationResponseDto>(sanitizedResult.Error);
            }

            // Source-Edit Protection: ONLY update en-US variant; target-locale SVGs remain completely untouched!
            if (enUsVariant is null)
            {
                enUsVariant = SvgImageVariant.Create(
                    Guid.NewGuid(), keyEntity.Id, projectId, environmentId, "en-US",
                    sanitizedResult.Value.SanitizedXml, sanitizedResult.Value.Sha256Checksum,
                    sanitizedResult.Value.ByteSize, fileName ?? "en-US.svg",
                    currentUserContext.UserId ?? Guid.Empty, utcNow);
                dbContext.SvgImageVariants.Add(enUsVariant);
                variants.Add(enUsVariant);
            }
            else
            {
                enUsVariant.ReplaceContent(
                    sanitizedResult.Value.SanitizedXml, sanitizedResult.Value.Sha256Checksum,
                    sanitizedResult.Value.ByteSize, fileName ?? "en-US.svg",
                    currentUserContext.UserId ?? Guid.Empty, utcNow);
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(projectId, environmentId, containerId, cancellationToken);

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, environment.Id, environment.Name, containerId,
                isActiveProd ? "LIVE_HOTFIX" : "SVG_BASE_REPLACED", keyEntity.KeyIdentifier, previousHash,
                enUsVariant?.Sha256Checksum ?? previousHash,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), mandatoryReason),
            cancellationToken);

        if (isActiveProd)
        {
            await webhookPublisher.PublishEventAsync(
                new DeliveryWebhookEvent("hotfix.applied", project.Id, environment.Id, containerId,
                    keyEntity.KeyIdentifier, "Base en-US SVG replaced on Active Production.", utcNow),
                cancellationToken);
        }

        var targetLocales = await GetProjectTargetLocalesAsync(project.LocaleCount, cancellationToken);
        return Result.Success(new SvgMutationResponseDto(
            MapToDto(keyEntity, variants, targetLocales, utcNow.AddDays(-7)),
            audit.CurrentHash));
    }
}
