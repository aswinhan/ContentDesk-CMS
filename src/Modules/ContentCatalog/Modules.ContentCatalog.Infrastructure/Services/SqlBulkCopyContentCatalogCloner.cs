namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SqlBulkCopyContentCatalogCloner(
    ContentCatalogDbContext dbContext,
    TimeProvider timeProvider) : IContentCatalogCloner
{
    public Task<ContentCatalogCloneResult> CloneEnvironmentContentAsync(
        Guid projectId,
        Guid sourceEnvironmentId,
        Guid targetEnvironmentId,
        IReadOnlyDictionary<Guid, Guid> containerIdMap,
        CancellationToken cancellationToken = default) =>
        ExecuteBulkCloneAsync(
            projectId,
            projectId,
            [sourceEnvironmentId],
            containerIdMap.Keys.ToArray(),
            new Dictionary<Guid, Guid> { [sourceEnvironmentId] = targetEnvironmentId },
            containerIdMap,
            cancellationToken);

    public Task<ContentCatalogCloneResult> CloneContainerContentAsync(
        Guid projectId,
        Guid environmentId,
        Guid sourceContainerId,
        Guid targetContainerId,
        CancellationToken cancellationToken = default) =>
        ExecuteBulkCloneAsync(
            projectId,
            projectId,
            [environmentId],
            [sourceContainerId],
            new Dictionary<Guid, Guid> { [environmentId] = environmentId },
            new Dictionary<Guid, Guid> { [sourceContainerId] = targetContainerId },
            cancellationToken);

    public Task<ContentCatalogCloneResult> CloneProjectContentAsync(
        Guid sourceProjectId,
        Guid targetProjectId,
        IReadOnlyDictionary<Guid, Guid> environmentIdMap,
        IReadOnlyDictionary<Guid, Guid> containerIdMap,
        CancellationToken cancellationToken = default) =>
        ExecuteBulkCloneAsync(
            sourceProjectId,
            targetProjectId,
            environmentIdMap.Keys.ToArray(),
            containerIdMap.Keys.ToArray(),
            environmentIdMap,
            containerIdMap,
            cancellationToken);

    private async Task<ContentCatalogCloneResult> ExecuteBulkCloneAsync(
        Guid sourceProjectId,
        Guid targetProjectId,
        Guid[] sourceEnvironmentIds,
        Guid[] sourceContainerIds,
        IReadOnlyDictionary<Guid, Guid> environmentIdMap,
        IReadOnlyDictionary<Guid, Guid> containerIdMap,
        CancellationToken cancellationToken)
    {
        if (sourceEnvironmentIds.Length == 0 || sourceContainerIds.Length == 0)
        {
            return new ContentCatalogCloneResult(0, 0, 0, 0, 0);
        }

        var sourceKeys = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(k => k.ProjectId == sourceProjectId &&
                        sourceEnvironmentIds.Contains(k.EnvironmentId) &&
                        sourceContainerIds.Contains(k.ContainerId))
            .ToListAsync(cancellationToken);

        var sourceKeyIds = sourceKeys.Select(k => k.Id).ToArray();
        var sourceValues = sourceKeyIds.Length == 0
            ? []
            : await dbContext.StaticTextValues
                .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
                .AsNoTracking()
                .Where(v => sourceKeyIds.Contains(v.StaticTextKeyId))
                .ToListAsync(cancellationToken);

        var sourceValueIds = sourceValues.Select(v => v.Id).ToArray();
        var sourceRevisions = sourceValueIds.Length == 0
            ? []
            : await dbContext.StaticTextValueRevisions
                .AsNoTracking()
                .Where(r => sourceValueIds.Contains(r.StaticTextValueId))
                .ToListAsync(cancellationToken);

        var sourceSvgKeys = await dbContext.SvgImageKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(s => s.ProjectId == sourceProjectId &&
                        sourceEnvironmentIds.Contains(s.EnvironmentId) &&
                        sourceContainerIds.Contains(s.ContainerId))
            .ToListAsync(cancellationToken);

        var sourceSvgKeyIds = sourceSvgKeys.Select(s => s.Id).ToArray();
        var sourceSvgVariants = sourceSvgKeyIds.Length == 0
            ? []
            : await dbContext.SvgImageVariants
                .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
                .AsNoTracking()
                .Where(v => sourceSvgKeyIds.Contains(v.SvgImageKeyId))
                .ToListAsync(cancellationToken);

        if (sourceKeys.Count == 0 && sourceSvgKeys.Count == 0)
        {
            return new ContentCatalogCloneResult(0, 0, 0, 0, 0);
        }

        var utcNow = timeProvider.GetUtcNow();
        var keyIdMap = sourceKeys.ToDictionary(k => k.Id, _ => Guid.NewGuid());
        var valueIdMap = sourceValues.ToDictionary(v => v.Id, _ => Guid.NewGuid());
        var svgKeyIdMap = sourceSvgKeys.ToDictionary(s => s.Id, _ => Guid.NewGuid());

        var keysTable = BuildStaticTextKeysTable(sourceKeys, keyIdMap, targetProjectId, environmentIdMap, containerIdMap, utcNow);
        var valuesTable = BuildStaticTextValuesTable(sourceValues, valueIdMap, keyIdMap, targetProjectId, environmentIdMap, utcNow);
        var revisionsTable = BuildRevisionsTable(sourceRevisions, valueIdMap, utcNow);
        var svgKeysTable = BuildSvgKeysTable(sourceSvgKeys, svgKeyIdMap, targetProjectId, environmentIdMap, containerIdMap, utcNow);
        var svgVariantsTable = BuildSvgVariantsTable(sourceSvgVariants, svgKeyIdMap, targetProjectId, environmentIdMap, utcNow);

        await WriteTablesInTransactionAsync(
            keysTable, valuesTable, revisionsTable, svgKeysTable, svgVariantsTable, cancellationToken);

        return new ContentCatalogCloneResult(
            sourceKeys.Count, sourceValues.Count, sourceRevisions.Count, sourceSvgKeys.Count, sourceSvgVariants.Count);
    }
}
