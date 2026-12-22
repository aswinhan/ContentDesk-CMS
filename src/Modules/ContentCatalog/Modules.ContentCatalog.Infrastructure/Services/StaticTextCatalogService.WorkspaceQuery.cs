namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class StaticTextCatalogService
{
    public async Task<Result<ContainerWorkspaceResponseDto>> GetContainerWorkspaceAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, null, enforceHotfixGuard: false, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<ContainerWorkspaceResponseDto>(scopeResult.Error);
        }

        var (project, _, container, _) = scopeResult.Value;
        var supportedLocales = await workspacePublicApi.GetActiveSupportedLocalesAsync(cancellationToken);
        var targetLocales = supportedLocales
            .Where(l => !l.IsMandatoryBase)
            .Take(Math.Max(1, project.LocaleCount))
            .Select(l => l.LocaleCode)
            .ToArray();

        var keys = await dbContext.StaticTextKeys.AsNoTracking()
            .Where(k => k.ContainerId == containerId)
            .Select(k => new { k.Id, k.UpdatedAtUtc, k.CreatedAtUtc })
            .ToListAsync(cancellationToken);

        var values = await dbContext.StaticTextValues.AsNoTracking()
            .Where(v => v.ProjectId == projectId && v.EnvironmentId == environmentId && v.LocaleCode != "en-US")
            .Join(
                dbContext.StaticTextKeys.AsNoTracking().Where(k => k.ContainerId == containerId),
                v => v.StaticTextKeyId,
                k => k.Id,
                (v, _) => new { v.StaticTextKeyId, v.Status, v.IsOutdated, v.ValueText })
            .ToListAsync(cancellationToken);

        var svgCount = await dbContext.SvgImageKeys.AsNoTracking()
            .CountAsync(s => s.ContainerId == containerId, cancellationToken);

        var totalKeys = keys.Count;
        var totalSlots = totalKeys * Math.Max(1, targetLocales.Length);
        var publishedSlots = values.Count(v => v.Status == TranslationStatus.Published && !v.IsOutdated);
        var needsReviewCount = values.Count(v => v.Status == TranslationStatus.NeedsReview || v.IsOutdated);
        var aiDraftCount = values.Count(v => v.Status == TranslationStatus.AiDraft && !v.IsOutdated);
        var populatedSlots = values.Count(v => !string.IsNullOrWhiteSpace(v.ValueText));
        var fallbackCount = Math.Max(0, totalSlots - populatedSlots);

        var publishedPct = totalSlots == 0 ? 100.0 : Math.Round(publishedSlots * 100.0 / totalSlots, 1);
        var reviewPctInt = totalSlots == 0 ? 0 : (int)Math.Round((needsReviewCount + aiDraftCount) * 100.0 / totalSlots);
        var publishedPctInt = (int)Math.Round(publishedPct);
        var fallbackPctInt = Math.Max(0, 100 - publishedPctInt - reviewPctInt);

        var lastUpdated = keys.Count > 0
            ? keys.Max(k => k.UpdatedAtUtc ?? k.CreatedAtUtc).ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture)
            : guardHelper.UtcNow.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);

        return Result.Success(new ContainerWorkspaceResponseDto(
            new ContainerWorkspaceContainerDto(
                container.Id.ToString("D"),
                container.ProjectId.ToString("D"),
                container.EnvironmentId.ToString("D"),
                container.Slug,
                container.Name,
                container.Description,
                totalKeys,
                svgCount,
                needsReviewCount + aiDraftCount,
                publishedPctInt,
                new ContainerWorkspaceSegmentBreakdownDto(publishedPctInt, reviewPctInt, fallbackPctInt),
                "mint",
                "statictext",
                lastUpdated),
            new ContainerWorkspaceSummaryDto(
                totalKeys,
                publishedPct,
                needsReviewCount,
                fallbackCount,
                targetLocales,
                new StaticTextFilterCountsDto(totalKeys, publishedSlots, needsReviewCount, aiDraftCount, fallbackCount))));
    }

    public async Task<CheckKeyAvailabilityDto> CheckKeyAvailabilityAsync(
        Guid containerId,
        string keyPath,
        CancellationToken cancellationToken = default)
    {
        var trimmed = (keyPath ?? string.Empty).Trim();
        if (trimmed.Length < 3)
        {
            return new CheckKeyAvailabilityDto(false);
        }

        var exists = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(k => k.ContainerId == containerId && k.KeyIdentifier == trimmed, cancellationToken);

        return new CheckKeyAvailabilityDto(!exists);
    }
}
