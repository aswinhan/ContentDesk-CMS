namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ContentCatalogAiApiService(
    ContentCatalogDbContext dbContext,
    IWorkspacePublicApi workspacePublicApi,
    CatalogGuardHelper guardHelper,
    TimeProvider timeProvider) : IContentCatalogAiApi
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<BatchAiScopeInfoDto?> ResolveScopeInfoAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default)
    {
        var project = await workspacePublicApi.GetProjectByIdAsync(projectId, cancellationToken);
        if (project is null)
        {
            return null;
        }

        var environment = await workspacePublicApi.GetEnvironmentByIdAsync(environmentId, cancellationToken);
        if (environment is null || environment.ProjectId != projectId)
        {
            return null;
        }

        var container = await workspacePublicApi.GetContainerByIdAsync(containerId, cancellationToken);
        if (container is null || container.ProjectId != projectId || container.EnvironmentId != environmentId)
        {
            return null;
        }

        var activeProdId = await workspacePublicApi.ResolveActiveProductionEnvironmentIdAsync(projectId, cancellationToken);
        return new BatchAiScopeInfoDto(
            project.Id,
            project.Name,
            environment.Id,
            environment.Name,
            container.Id,
            container.Slug,
            activeProdId == environment.Id);
    }

    public async Task<string?> ResolveProjectNameAsync(
        Guid projectId,
        CancellationToken cancellationToken = default) =>
        (await workspacePublicApi.GetProjectByIdAsync(projectId, cancellationToken))?.Name;

    public async Task<IReadOnlyList<string>> GetActiveTargetLocalesAsync(
        CancellationToken cancellationToken = default)
    {
        var locales = await workspacePublicApi.GetActiveSupportedLocalesAsync(cancellationToken);
        return locales
            .Where(l => !l.IsMandatoryBase && !string.Equals(l.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))
            .Select(l => l.LocaleCode)
            .ToArray();
    }

    public async Task<IReadOnlyList<AiSourceKeyDto>> GetBatchAiSourceKeysAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        IReadOnlyList<Guid>? keyIds,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(k => k.ProjectId == projectId && k.EnvironmentId == environmentId && k.ContainerId == containerId);

        if (keyIds is { Count: > 0 })
        {
            var idSet = keyIds.Distinct().ToArray();
            query = query.Where(k => idSet.Contains(k.Id));
        }

        var keys = await query.OrderBy(k => k.KeyIdentifier).ToListAsync(cancellationToken);
        if (keys.Count == 0)
        {
            return [];
        }

        var fetchedKeyIds = keys.Select(k => k.Id).ToArray();
        var values = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(v => fetchedKeyIds.Contains(v.StaticTextKeyId))
            .ToListAsync(cancellationToken);

        var valuesByKey = values.GroupBy(v => v.StaticTextKeyId).ToDictionary(g => g.Key, g => g.ToList());
        var result = new List<AiSourceKeyDto>(keys.Count);

        foreach (var key in keys)
        {
            var keyValues = valuesByKey.GetValueOrDefault(key.Id, []);
            var enUs = keyValues.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase));
            if (enUs is null || string.IsNullOrWhiteSpace(enUs.ValueText))
            {
                continue;
            }

            var statuses = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var val in keyValues.Where(v => !string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase)))
            {
                statuses[val.LocaleCode] = val.Status.ToString();
            }

            result.Add(new AiSourceKeyDto(
                key.Id, key.ProjectId, key.EnvironmentId, key.ContainerId,
                key.KeyIdentifier, key.ContextNotes, key.MaxCharacterLimit,
                key.FormatMode == ContentFormatMode.SanitizedHtml, enUs.ValueText, statuses));
        }

        return result;
    }
}
