namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class StaticTextCatalogService
{
    public async Task<Result<SaveStaticTextResultDto>> UpdateStaticTextAsync(
        CreateOrUpdateStaticTextInput input,
        CancellationToken cancellationToken = default)
    {
        if (!input.KeyId.HasValue)
        {
            return Result.Failure<SaveStaticTextResultDto>(Error.Validation("Catalog.KeyIdRequired", "KeyId is required."));
        }

        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            input.ProjectId, input.EnvironmentId, input.ContainerId, input.MandatoryReason, enforceHotfixGuard: true, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<SaveStaticTextResultDto>(scopeResult.Error);
        }

        var (project, environment, _, isActiveProd) = scopeResult.Value;
        var keyEntity = await dbContext.StaticTextKeys
            .FirstOrDefaultAsync(k => k.Id == input.KeyId.Value && k.ContainerId == input.ContainerId, cancellationToken);

        if (keyEntity is null)
        {
            return Result.Failure<SaveStaticTextResultDto>(
                Error.NotFound("Catalog.StaticTextKeyNotFound", "StaticText key was not found."));
        }

        var existingValues = await dbContext.StaticTextValues
            .Where(v => v.StaticTextKeyId == keyEntity.Id)
            .ToListAsync(cancellationToken);

        var formatMode = ParseFormatMode(input.FormatMode);
        var isHtml = formatMode == ContentFormatMode.SanitizedHtml;
        var sanitizedEnUs = isHtml ? CatalogGuardHelper.SanitizeRichHtml(input.EnUsValue) : input.EnUsValue.Trim();

        if (string.IsNullOrWhiteSpace(sanitizedEnUs))
        {
            return Result.Failure<SaveStaticTextResultDto>(
                Error.Validation("Catalog.EnUsRequired", "Mandatory en-US source text cannot be empty."));
        }

        var utcNow = guardHelper.UtcNow;
        var enUsEntity = existingValues.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase));
        var previousEnUs = enUsEntity?.ValueText ?? string.Empty;

        var extracted = ruleQaService.ExtractProtectedTokens(sanitizedEnUs, isHtml);
        var sourceChanged = keyEntity.UpdateMetadataAndSourceHash(
            input.TranslatorNotes, input.MaxLength, formatMode,
            JsonSerializer.Serialize(extracted.Tokens, JsonOptions), sanitizedEnUs, utcNow);

        UpdateEnUsValueAndRevision(input, keyEntity, existingValues, enUsEntity, sanitizedEnUs, sourceChanged, utcNow);
        var updatedLocales = ApplyTargetUpdatesOnSave(input, keyEntity, existingValues, sanitizedEnUs, isHtml, utcNow);

        if (sourceChanged)
        {
            foreach (var target in existingValues.Where(v =>
                !string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase) &&
                !updatedLocales.Contains(v.LocaleCode)))
            {
                var reEvalFlags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(sanitizedEnUs, target.ValueText, isHtml, input.MaxLength));
                target.MarkOutdated(JsonSerializer.Serialize(reEvalFlags, JsonOptions), utcNow);
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(input.ProjectId, input.EnvironmentId, input.ContainerId, cancellationToken);

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, environment.Id, environment.Name, input.ContainerId,
                isActiveProd ? "LIVE_HOTFIX" : "STATICTEXT_UPDATED", keyEntity.KeyIdentifier, previousEnUs, sanitizedEnUs,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), input.MandatoryReason,
                new JsonObject { ["keyPath"] = keyEntity.KeyIdentifier, ["beforeEnUs"] = previousEnUs, ["afterEnUs"] = sanitizedEnUs }),
            cancellationToken);

        if (isActiveProd)
        {
            await webhookPublisher.PublishEventAsync(
                new DeliveryWebhookEvent("hotfix.applied", project.Id, environment.Id, input.ContainerId,
                    keyEntity.KeyIdentifier, $"Hotfix applied to '{keyEntity.KeyIdentifier}' on Active Production.", utcNow),
                cancellationToken);
        }

        return Result.Success(new SaveStaticTextResultDto(MapToDto(keyEntity, existingValues), audit.CurrentHash));
    }
}
