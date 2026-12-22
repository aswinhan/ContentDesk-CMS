namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ContentCatalogReadApiService
{
    public async Task<IReadOnlyList<CatalogStaticTextReadItemDto>> GetContainerStaticTextForDeliveryAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default)
    {
        var keys = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(k => k.ProjectId == projectId && k.EnvironmentId == environmentId && k.ContainerId == containerId)
            .OrderBy(k => k.KeyIdentifier)
            .ToListAsync(cancellationToken);

        var keyIds = keys.Select(k => k.Id).ToArray();
        var values = keyIds.Length == 0
            ? []
            : await dbContext.StaticTextValues
                .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
                .AsNoTracking()
                .Where(v => keyIds.Contains(v.StaticTextKeyId))
                .ToListAsync(cancellationToken);

        var valuesLookup = values.GroupBy(v => v.StaticTextKeyId).ToDictionary(g => g.Key, g => g.ToList());

        return keys.Select(k => new CatalogStaticTextReadItemDto(
            k.Id,
            k.ProjectId,
            k.EnvironmentId,
            k.ContainerId,
            k.KeyIdentifier,
            k.FormatMode.ToString(),
            k.MaxCharacterLimit,
            valuesLookup.GetValueOrDefault(k.Id, [])
                .Select(v => new CatalogStaticTextValueReadDto(
                    v.Id, v.LocaleCode, v.ValueText, v.Status.ToString(), v.ConfidenceScore, v.IsOutdated, v.Version))
                .ToArray()))
            .ToArray();
    }

    public async Task<IReadOnlyList<CatalogSvgReadItemDto>> GetContainerSvgsForDeliveryAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default)
    {
        var keys = await dbContext.SvgImageKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(s => s.ProjectId == projectId && s.EnvironmentId == environmentId && s.ContainerId == containerId)
            .OrderBy(s => s.KeyIdentifier)
            .ToListAsync(cancellationToken);

        var keyIds = keys.Select(k => k.Id).ToArray();
        var variants = keyIds.Length == 0
            ? []
            : await dbContext.SvgImageVariants
                .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
                .AsNoTracking()
                .Where(v => keyIds.Contains(v.SvgImageKeyId))
                .ToListAsync(cancellationToken);

        var variantsLookup = variants.GroupBy(v => v.SvgImageKeyId).ToDictionary(g => g.Key, g => g.ToList());

        return keys.Select(k => new CatalogSvgReadItemDto(
            k.Id,
            k.ProjectId,
            k.EnvironmentId,
            k.ContainerId,
            k.KeyIdentifier,
            k.Description,
            variantsLookup.GetValueOrDefault(k.Id, [])
                .Select(v => new CatalogSvgVariantReadDto(v.LocaleCode, v.SanitizedSvgXml, v.Sha256Checksum, v.ByteSize))
                .ToArray()))
            .ToArray();
    }
}
