namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ContentCatalogAiApiService
{
    public async Task<LqaApprovalTargetInfoDto?> ApproveLqaSegmentAsync(
        Guid staticTextValueId,
        string? editedTargetText,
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

        var enUs = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.StaticTextKeyId == val.StaticTextKeyId && v.LocaleCode == "en-US", cancellationToken);

        if (key is null || enUs is null)
        {
            return null;
        }

        var previousText = val.ValueText;
        var previousStatus = val.Status.ToString();
        var finalText = editedTargetText is not null
            ? (key.FormatMode == ContentFormatMode.SanitizedHtml ? CatalogGuardHelper.SanitizeRichHtml(editedTargetText) : editedTargetText)
            : val.ValueText;

        var utcNow = timeProvider.GetUtcNow();
        val.UpdateTranslation(
            finalText, TranslationStatus.Approved, val.ConfidenceScore, ruleQaFlagsJson, isOutdated: false, reviewerUserId, utcNow);

        dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
            Guid.NewGuid(), val.Id, val.Version, finalText, TranslationStatus.Approved,
            reviewerUserId, RevisionActorType.Human, "Approved in LQA Review Queue", utcNow));

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(val.ProjectId, val.EnvironmentId, key.ContainerId, cancellationToken);

        return new LqaApprovalTargetInfoDto(
            val.Id, key.Id, val.ProjectId, val.EnvironmentId, key.ContainerId,
            key.KeyIdentifier, val.LocaleCode, enUs.ValueText, previousText,
            finalText, previousStatus, val.ConfidenceScore, ruleQaFlagsJson);
    }

    public async Task<LqaApprovalTargetInfoDto?> RejectLqaSegmentAsync(
        Guid staticTextValueId,
        string reason,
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

        var enUs = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.StaticTextKeyId == val.StaticTextKeyId && v.LocaleCode == "en-US", cancellationToken);

        if (key is null || enUs is null)
        {
            return null;
        }

        var previousText = val.ValueText;
        var previousStatus = val.Status.ToString();
        var utcNow = timeProvider.GetUtcNow();

        val.UpdateTranslation(
            val.ValueText, TranslationStatus.NeedsReview, val.ConfidenceScore, val.RuleQaFlagsJson, val.IsOutdated, reviewerUserId, utcNow);

        dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
            Guid.NewGuid(), val.Id, val.Version, val.ValueText, TranslationStatus.NeedsReview,
            reviewerUserId, RevisionActorType.Human, $"LQA Rejected: {reason.Trim()}", utcNow));

        await dbContext.SaveChangesAsync(cancellationToken);
        await guardHelper.EvictScopeCacheAsync(val.ProjectId, val.EnvironmentId, key.ContainerId, cancellationToken);

        return new LqaApprovalTargetInfoDto(
            val.Id, key.Id, val.ProjectId, val.EnvironmentId, key.ContainerId,
            key.KeyIdentifier, val.LocaleCode, enUs.ValueText, previousText,
            val.ValueText, previousStatus, val.ConfidenceScore, val.RuleQaFlagsJson);
    }
}
