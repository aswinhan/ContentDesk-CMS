namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class StaticTextCatalogService
{
    public async Task<Result<SaveStaticTextResultDto>> CreateStaticTextAsync(
        CreateOrUpdateStaticTextInput input,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            input.ProjectId, input.EnvironmentId, input.ContainerId, input.MandatoryReason, enforceHotfixGuard: true, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<SaveStaticTextResultDto>(scopeResult.Error);
        }

        var (project, environment, _, isActiveProd) = scopeResult.Value;
        var keyIdentifier = input.KeyPath.Trim();

        var duplicateExists = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(k => k.ContainerId == input.ContainerId && k.KeyIdentifier == keyIdentifier, cancellationToken);

        if (duplicateExists)
        {
            return Result.Failure<SaveStaticTextResultDto>(
                Error.Conflict("Catalog.DuplicateStaticTextKey", $"StaticText key '{keyIdentifier}' already exists in this container."));
        }

        var formatMode = ParseFormatMode(input.FormatMode);
        var isHtml = formatMode == ContentFormatMode.SanitizedHtml;
        var sanitizedEnUs = isHtml ? CatalogGuardHelper.SanitizeRichHtml(input.EnUsValue) : input.EnUsValue.Trim();

        if (string.IsNullOrWhiteSpace(sanitizedEnUs))
        {
            return Result.Failure<SaveStaticTextResultDto>(
                Error.Validation("Catalog.EnUsRequired", "Mandatory en-US source text cannot be empty."));
        }

        var utcNow = guardHelper.UtcNow;
        var extracted = ruleQaService.ExtractProtectedTokens(sanitizedEnUs, isHtml);
        var keyEntity = StaticTextKey.Create(
            Guid.NewGuid(), input.ProjectId, input.EnvironmentId, input.ContainerId,
            keyIdentifier, input.TranslatorNotes, input.MaxLength, formatMode,
            JsonSerializer.Serialize(extracted.Tokens, JsonOptions), sanitizedEnUs, utcNow);

        dbContext.StaticTextKeys.Add(keyEntity);

        var enUsValueEntity = StaticTextValue.Create(
            Guid.NewGuid(), keyEntity.Id, input.ProjectId, input.EnvironmentId,
            "en-US", sanitizedEnUs, TranslationStatus.Published, 100, "[]",
            currentUserContext.UserId, utcNow);

        dbContext.StaticTextValues.Add(enUsValueEntity);
        dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
            Guid.NewGuid(), enUsValueEntity.Id, 1, sanitizedEnUs, TranslationStatus.Published,
            currentUserContext.UserId, RevisionActorType.Human,
            input.MandatoryReason ?? "Initial en-US base key creation", utcNow));

        var createdValues = new List<StaticTextValue> { enUsValueEntity };
        ApplyTargetUpdatesOnSave(input, keyEntity, createdValues, sanitizedEnUs, isHtml, utcNow);

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(input.ProjectId, input.EnvironmentId, input.ContainerId, cancellationToken);

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, environment.Id, environment.Name, input.ContainerId,
                isActiveProd ? "LIVE_HOTFIX" : "STATICTEXT_CREATED", keyIdentifier, "None", sanitizedEnUs,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), input.MandatoryReason,
                new JsonObject { ["keyPath"] = keyIdentifier, ["en-US"] = sanitizedEnUs }),
            cancellationToken);

        if (isActiveProd)
        {
            await webhookPublisher.PublishEventAsync(
                new DeliveryWebhookEvent("hotfix.applied", project.Id, environment.Id, input.ContainerId,
                    keyIdentifier, $"Created key '{keyIdentifier}' on Active Production.", utcNow),
                cancellationToken);
        }

        return Result.Success(new SaveStaticTextResultDto(MapToDto(keyEntity, createdValues), audit.CurrentHash));
    }
}
