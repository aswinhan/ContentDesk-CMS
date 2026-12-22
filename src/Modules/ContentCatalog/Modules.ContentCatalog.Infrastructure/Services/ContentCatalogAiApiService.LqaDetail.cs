namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ContentCatalogAiApiService
{
    public async Task<LqaSegmentRecordDto?> GetLqaSegmentByValueIdAsync(
        Guid staticTextValueId,
        CancellationToken cancellationToken = default)
    {
        var val = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.Id == staticTextValueId && v.LocaleCode != "en-US", cancellationToken);

        if (val is null)
        {
            return null;
        }

        var key = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .FirstOrDefaultAsync(k => k.Id == val.StaticTextKeyId, cancellationToken);

        var enUs = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.StaticTextKeyId == val.StaticTextKeyId && v.LocaleCode == "en-US", cancellationToken);

        if (key is null || enUs is null)
        {
            return null;
        }

        string? previousSource = null;
        if (val.IsOutdated)
        {
            var prevMap = await LoadPreviousEnUsTextAsync([enUs.Id], cancellationToken);
            previousSource = prevMap.GetValueOrDefault(enUs.Id);
        }

        var project = await workspacePublicApi.GetProjectByIdAsync(val.ProjectId, cancellationToken);
        var env = await workspacePublicApi.GetEnvironmentByIdAsync(val.EnvironmentId, cancellationToken);
        var ctr = await workspacePublicApi.GetContainerByIdAsync(key.ContainerId, cancellationToken);

        return new LqaSegmentRecordDto(
            val.Id, key.Id,
            val.ProjectId, project?.Name ?? "Project",
            val.EnvironmentId, env?.Name ?? "stage",
            key.ContainerId, ctr?.Slug ?? "container",
            key.KeyIdentifier, val.LocaleCode, enUs.ValueText, previousSource,
            val.ValueText, key.MaxCharacterLimit, key.FormatMode == ContentFormatMode.SanitizedHtml,
            val.Status.ToString(), val.ConfidenceScore ?? 85, val.RuleQaFlagsJson,
            val.IsOutdated, val.UpdatedAtUtc ?? val.CreatedAtUtc);
    }

    public async Task<LqaSegmentRecordDto?> UpdateLqaSegmentTextAsync(
        Guid staticTextValueId,
        string targetText,
        string ruleQaFlagsJson,
        Guid? reviewerUserId,
        CancellationToken cancellationToken = default)
    {
        var val = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .FirstOrDefaultAsync(v => v.Id == staticTextValueId && v.LocaleCode != "en-US", cancellationToken);

        if (val is null)
        {
            return null;
        }

        var key = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .FirstOrDefaultAsync(k => k.Id == val.StaticTextKeyId, cancellationToken);

        if (key is null)
        {
            return null;
        }

        var utcNow = timeProvider.GetUtcNow();
        var nextText = key.FormatMode == ContentFormatMode.SanitizedHtml
            ? CatalogGuardHelper.SanitizeRichHtml(targetText)
            : targetText;

        var nextStatus = val.Status == TranslationStatus.AiDraft ? TranslationStatus.AiDraft : TranslationStatus.NeedsReview;
        val.UpdateTranslation(
            nextText, nextStatus, val.ConfidenceScore, ruleQaFlagsJson, val.IsOutdated, reviewerUserId, utcNow);

        dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
            Guid.NewGuid(), val.Id, val.Version, nextText, nextStatus,
            reviewerUserId, RevisionActorType.Human, "LQA inline edit", utcNow));

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(val.ProjectId, val.EnvironmentId, key.ContainerId, cancellationToken);

        return await GetLqaSegmentByValueIdAsync(staticTextValueId, cancellationToken);
    }
}
