namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class StaticTextCatalogService
{
    private void UpdateEnUsValueAndRevision(
        CreateOrUpdateStaticTextInput input,
        StaticTextKey keyEntity,
        List<StaticTextValue> existingValues,
        StaticTextValue? enUsEntity,
        string sanitizedEnUs,
        bool sourceChanged,
        DateTimeOffset utcNow)
    {
        if (enUsEntity is null)
        {
            enUsEntity = StaticTextValue.Create(
                Guid.NewGuid(), keyEntity.Id, input.ProjectId, input.EnvironmentId,
                "en-US", sanitizedEnUs, TranslationStatus.Published, 100, "[]",
                currentUserContext.UserId, utcNow);
            dbContext.StaticTextValues.Add(enUsEntity);
            existingValues.Add(enUsEntity);
            dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                Guid.NewGuid(), enUsEntity.Id, 1, sanitizedEnUs, TranslationStatus.Published,
                currentUserContext.UserId, RevisionActorType.Human, input.MandatoryReason, utcNow));
        }
        else if (sourceChanged)
        {
            enUsEntity.UpdateTranslation(
                sanitizedEnUs, TranslationStatus.Published, 100, "[]", isOutdated: false, currentUserContext.UserId, utcNow);
            dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                Guid.NewGuid(), enUsEntity.Id, enUsEntity.Version, sanitizedEnUs, TranslationStatus.Published,
                currentUserContext.UserId, RevisionActorType.Human,
                input.MandatoryReason ?? "Updated en-US source", utcNow));
        }
    }

    private HashSet<string> ApplyTargetUpdatesOnSave(
        CreateOrUpdateStaticTextInput input,
        StaticTextKey keyEntity,
        List<StaticTextValue> existingValues,
        string sanitizedEnUs,
        bool isHtml,
        DateTimeOffset utcNow)
    {
        var updatedLocales = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (input.Translations is null)
        {
            return updatedLocales;
        }

        foreach (var (localeKey, entry) in input.Translations)
        {
            var locale = string.IsNullOrWhiteSpace(entry.Locale) ? localeKey : entry.Locale.Trim();
            if (string.Equals(locale, "en-US", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            updatedLocales.Add(locale);
            var rawTarget = entry.Value ?? string.Empty;
            var targetValue = isHtml ? CatalogGuardHelper.SanitizeRichHtml(rawTarget) : rawTarget;
            var qaFlags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(sanitizedEnUs, targetValue, isHtml, input.MaxLength));
            var flagsJson = JsonSerializer.Serialize(qaFlags, JsonOptions);
            var status = ParseTranslationStatus(entry.Status, input.SendToLqa, targetValue);

            var existingTarget = existingValues.FirstOrDefault(v => string.Equals(v.LocaleCode, locale, StringComparison.OrdinalIgnoreCase));
            if (existingTarget is null)
            {
                existingTarget = StaticTextValue.Create(
                    Guid.NewGuid(), keyEntity.Id, input.ProjectId, input.EnvironmentId,
                    locale, targetValue, status, (byte?)entry.LqaConfidence, flagsJson,
                    currentUserContext.UserId, utcNow);
                dbContext.StaticTextValues.Add(existingTarget);
                existingValues.Add(existingTarget);
                dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                    Guid.NewGuid(), existingTarget.Id, 1, targetValue, status,
                    currentUserContext.UserId, RevisionActorType.Human,
                    input.MandatoryReason ?? "Target translation added", utcNow));
            }
            else
            {
                existingTarget.UpdateTranslation(
                    targetValue, status, (byte?)entry.LqaConfidence, flagsJson, isOutdated: false, currentUserContext.UserId, utcNow);
                dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                    Guid.NewGuid(), existingTarget.Id, existingTarget.Version, targetValue, status,
                    currentUserContext.UserId, RevisionActorType.Human,
                    input.MandatoryReason ?? "Target translation updated", utcNow));
            }
        }

        return updatedLocales;
    }
}
