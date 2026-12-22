namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ContentCatalogReadApiService(
    ContentCatalogDbContext dbContext) : IContentCatalogReadApi
{
    public async Task<IReadOnlyDictionary<Guid, ContainerCatalogStatsDto>> GetContainerStatsAsync(
        IEnumerable<Guid> containerIds,
        CancellationToken cancellationToken = default)
    {
        var ids = containerIds.Distinct().ToArray();
        if (ids.Length == 0)
        {
            return new Dictionary<Guid, ContainerCatalogStatsDto>();
        }

        var keys = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(k => ids.Contains(k.ContainerId))
            .Select(k => new { k.Id, k.ContainerId })
            .ToListAsync(cancellationToken);

        var keyContainerMap = keys.ToDictionary(k => k.Id, k => k.ContainerId);
        var keyIds = keys.Select(k => k.Id).ToArray();

        var values = keyIds.Length == 0
            ? []
            : await dbContext.StaticTextValues
                .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
                .AsNoTracking()
                .Where(v => keyIds.Contains(v.StaticTextKeyId) && v.LocaleCode != "en-US")
                .Select(v => new { v.StaticTextKeyId, v.Status, v.IsOutdated })
                .ToListAsync(cancellationToken);

        var svgCounts = await dbContext.SvgImageKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(s => ids.Contains(s.ContainerId))
            .GroupBy(s => s.ContainerId)
            .Select(g => new { ContainerId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ContainerId, x => x.Count, cancellationToken);

        var result = new Dictionary<Guid, ContainerCatalogStatsDto>(ids.Length);
        var keysByContainer = keys.GroupBy(k => k.ContainerId).ToDictionary(g => g.Key, g => g.Count());
        var valuesByContainer = values
            .Where(v => keyContainerMap.ContainsKey(v.StaticTextKeyId))
            .GroupBy(v => keyContainerMap[v.StaticTextKeyId])
            .ToDictionary(g => g.Key, g => g.ToList());

        foreach (var containerId in ids)
        {
            var containerValues = valuesByContainer.GetValueOrDefault(containerId, []);
            var pendingLqa = containerValues.Count(v =>
                v.IsOutdated || v.Status is TranslationStatus.AiDraft or TranslationStatus.NeedsReview);
            var publishedCount = containerValues.Count(v => v.Status == TranslationStatus.Published);

            result[containerId] = new ContainerCatalogStatsDto(
                containerId,
                keysByContainer.GetValueOrDefault(containerId, 0),
                svgCounts.GetValueOrDefault(containerId, 0),
                pendingLqa,
                publishedCount,
                containerValues.Count);
        }

        return result;
    }

    public async Task<IReadOnlyDictionary<Guid, EnvironmentCatalogStatsDto>> GetEnvironmentStatsAsync(
        IEnumerable<Guid> environmentIds,
        CancellationToken cancellationToken = default)
    {
        var ids = environmentIds.Distinct().ToArray();
        if (ids.Length == 0)
        {
            return new Dictionary<Guid, EnvironmentCatalogStatsDto>();
        }

        var staticCounts = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(k => ids.Contains(k.EnvironmentId))
            .GroupBy(k => k.EnvironmentId)
            .Select(g => new { EnvId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.EnvId, x => x.Count, cancellationToken);

        var svgCounts = await dbContext.SvgImageKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(s => ids.Contains(s.EnvironmentId))
            .GroupBy(s => s.EnvironmentId)
            .Select(g => new { EnvId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.EnvId, x => x.Count, cancellationToken);

        var values = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(v => ids.Contains(v.EnvironmentId) && v.RuleQaFlagsJson != "[]")
            .Select(v => new { v.EnvironmentId, v.RuleQaFlagsJson })
            .ToListAsync(cancellationToken);

        var errorCounts = new Dictionary<Guid, int>();
        foreach (var item in values)
        {
            try
            {
                var flags = JsonSerializer.Deserialize<RuleQaFlag[]>(item.RuleQaFlagsJson);
                var count = flags?.Count(f => f.Severity == RuleQaSeverity.Error) ?? 0;
                if (count > 0)
                {
                    errorCounts[item.EnvironmentId] = errorCounts.GetValueOrDefault(item.EnvironmentId, 0) + count;
                }
            }
            catch (JsonException)
            {
            }
        }

        return ids.ToDictionary(
            id => id,
            id => new EnvironmentCatalogStatsDto(
                id,
                staticCounts.GetValueOrDefault(id, 0),
                svgCounts.GetValueOrDefault(id, 0),
                errorCounts.GetValueOrDefault(id, 0)));
    }
}
