namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SvgCatalogService
{
    public async Task<Result<SvgAssetsListResponseDto>> ListSvgsAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string? search,
        string? filter,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, null, enforceHotfixGuard: false, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<SvgAssetsListResponseDto>(scopeResult.Error);
        }

        var targetLocales = await GetProjectTargetLocalesAsync(scopeResult.Value.Project.LocaleCount, cancellationToken);
        var keys = await dbContext.SvgImageKeys.AsNoTracking()
            .Where(k => k.ContainerId == containerId)
            .OrderByDescending(k => k.UpdatedAtUtc ?? k.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var keyIds = keys.Select(k => k.Id).ToArray();
        var variants = keyIds.Length == 0
            ? []
            : await dbContext.SvgImageVariants.AsNoTracking()
                .Where(v => keyIds.Contains(v.SvgImageKeyId))
                .ToListAsync(cancellationToken);

        var variantsByKey = variants.GroupBy(v => v.SvgImageKeyId).ToDictionary(g => g.Key, g => (IReadOnlyList<SvgImageVariant>)g.ToList());
        var weekCutoff = guardHelper.UtcNow.AddDays(-7);

        var allMapped = keys
            .Select(k => MapToDto(k, variantsByKey.GetValueOrDefault(k.Id, []), targetLocales, weekCutoff))
            .ToList();

        var filtered = allMapped.AsEnumerable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            filtered = filtered.Where(item =>
                item.KeyPath.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                (item.Title?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false) ||
                item.Sha256.Contains(term, StringComparison.OrdinalIgnoreCase));
        }

        if (!string.IsNullOrWhiteSpace(filter) && !string.Equals(filter, "all", StringComparison.OrdinalIgnoreCase))
        {
            filtered = filter.Trim().ToLowerInvariant() switch
            {
                "fully_localized" => filtered.Where(item => item.FallbackLocales.Count == 0),
                "partial_fallback" => filtered.Where(item => item.FallbackLocales.Count > 0),
                "updated_week" => filtered.Where(item => item.UpdatedThisWeek),
                _ => filtered
            };
        }

        var resultItems = filtered.ToArray();
        var summary = new SvgSummaryDto(
            allMapped.Count,
            allMapped.Sum(x => x.LocalizedLocales.Count),
            allMapped.Sum(x => x.FallbackLocales.Count),
            new SvgFilterCountsDto(
                allMapped.Count,
                allMapped.Count(x => x.FallbackLocales.Count == 0),
                allMapped.Count(x => x.FallbackLocales.Count > 0),
                allMapped.Count(x => x.UpdatedThisWeek)));

        return Result.Success(new SvgAssetsListResponseDto(resultItems, resultItems.Length, summary));
    }

    public async Task<Result<SvgDetailResponseDto>> GetSvgDetailAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, null, enforceHotfixGuard: false, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<SvgDetailResponseDto>(scopeResult.Error);
        }

        var key = await dbContext.SvgImageKeys.AsNoTracking()
            .FirstOrDefaultAsync(k => k.Id == keyId && k.ContainerId == containerId, cancellationToken);

        if (key is null)
        {
            return Result.Failure<SvgDetailResponseDto>(Error.NotFound("Catalog.SvgKeyNotFound", "SVG asset key was not found."));
        }

        var variants = await dbContext.SvgImageVariants.AsNoTracking()
            .Where(v => v.SvgImageKeyId == key.Id)
            .ToListAsync(cancellationToken);

        var targetLocales = await GetProjectTargetLocalesAsync(scopeResult.Value.Project.LocaleCount, cancellationToken);
        var asset = MapToDto(key, variants, targetLocales, guardHelper.UtcNow.AddDays(-7));

        var localeMeta = variants
            .Where(v => !string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))
            .ToDictionary(
                v => v.LocaleCode,
                v => new SvgLocaleMetaDto(
                    Math.Round(v.ByteSize / 1024.0, 2),
                    v.UpdatedBy ?? v.CreatedBy ?? "System",
                    v.UploadedAtUtc.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
                    v.Sha256Checksum,
                    v.OriginalFileName),
                StringComparer.OrdinalIgnoreCase);

        return Result.Success(new SvgDetailResponseDto(asset, targetLocales, localeMeta));
    }
}
