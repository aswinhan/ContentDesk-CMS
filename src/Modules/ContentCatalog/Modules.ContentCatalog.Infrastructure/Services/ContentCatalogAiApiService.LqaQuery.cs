namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class ContentCatalogAiApiService
{
    public async Task<IReadOnlyList<LqaSegmentRecordDto>> GetScopedLqaPendingSegmentsAsync(
        IReadOnlyCollection<Guid> projectIds,
        IReadOnlyCollection<Guid> environmentIds,
        bool isAdmin = false,
        CancellationToken cancellationToken = default)
    {
        if (!isAdmin && (projectIds.Count == 0 || environmentIds.Count == 0))
        {
            return [];
        }

        var candidateValues = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(v => (isAdmin || (projectIds.Contains(v.ProjectId) && environmentIds.Contains(v.EnvironmentId)))
                        && v.LocaleCode != "en-US"
                        && (v.IsOutdated
                            || v.Status == TranslationStatus.AiDraft
                            || v.Status == TranslationStatus.NeedsReview
                            || v.RuleQaFlagsJson != "[]"))
            .OrderBy(v => v.ConfidenceScore ?? 50)
            .ThenByDescending(v => v.UpdatedAtUtc ?? v.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var pendingValues = candidateValues
            .Where(v => IsPendingLqa(v.Status, v.IsOutdated, v.RuleQaFlagsJson))
            .ToList();

        if (pendingValues.Count == 0)
        {
            return [];
        }

        var keyIds = pendingValues.Select(v => v.StaticTextKeyId).Distinct().ToArray();
        var keys = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(k => keyIds.Contains(k.Id))
            .ToDictionaryAsync(k => k.Id, cancellationToken);

        var enUsValues = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(v => keyIds.Contains(v.StaticTextKeyId) && v.LocaleCode == "en-US")
            .ToListAsync(cancellationToken);

        var enUsMap = enUsValues.ToDictionary(v => v.StaticTextKeyId, v => v);
        var outdatedEnUsValueIds = pendingValues
            .Where(v => v.IsOutdated && enUsMap.ContainsKey(v.StaticTextKeyId))
            .Select(v => enUsMap[v.StaticTextKeyId].Id)
            .Distinct()
            .ToArray();

        var previousEnUsMap = await LoadPreviousEnUsTextAsync(outdatedEnUsValueIds, cancellationToken);
        var scopeNames = await LoadScopeNamesAsync(pendingValues, keys, cancellationToken);

        var result = new List<LqaSegmentRecordDto>(pendingValues.Count);
        foreach (var val in pendingValues)
        {
            if (!keys.TryGetValue(val.StaticTextKeyId, out var key) ||
                !enUsMap.TryGetValue(val.StaticTextKeyId, out var enUs))
            {
                continue;
            }

            result.Add(new LqaSegmentRecordDto(
                val.Id, key.Id,
                val.ProjectId, scopeNames.Projects.GetValueOrDefault(val.ProjectId, "Project"),
                val.EnvironmentId, scopeNames.Environments.GetValueOrDefault(val.EnvironmentId, "stage"),
                key.ContainerId, scopeNames.Containers.GetValueOrDefault(key.ContainerId, "container"),
                key.KeyIdentifier, val.LocaleCode, enUs.ValueText,
                val.IsOutdated ? previousEnUsMap.GetValueOrDefault(enUs.Id) : null,
                val.ValueText, key.MaxCharacterLimit, key.FormatMode == ContentFormatMode.SanitizedHtml,
                val.Status.ToString(), val.ConfidenceScore ?? 85, val.RuleQaFlagsJson,
                val.IsOutdated, val.UpdatedAtUtc ?? val.CreatedAtUtc));
        }

        return result;
    }

    private async Task<(Dictionary<Guid, string> Projects, Dictionary<Guid, string> Environments, Dictionary<Guid, string> Containers)> LoadScopeNamesAsync<T>(
        IEnumerable<T> values,
        Dictionary<Guid, StaticTextKey> keys,
        CancellationToken cancellationToken) where T : class
    {
        var projects = new Dictionary<Guid, string>();
        var environments = new Dictionary<Guid, string>();
        var containers = new Dictionary<Guid, string>();

        foreach (var key in keys.Values)
        {
            if (!projects.ContainsKey(key.ProjectId))
            {
                var p = await workspacePublicApi.GetProjectByIdAsync(key.ProjectId, cancellationToken);
                if (p is not null) projects[key.ProjectId] = p.Name;
            }

            if (!environments.ContainsKey(key.EnvironmentId))
            {
                var e = await workspacePublicApi.GetEnvironmentByIdAsync(key.EnvironmentId, cancellationToken);
                if (e is not null) environments[key.EnvironmentId] = e.Name;
            }

            if (!containers.ContainsKey(key.ContainerId))
            {
                var c = await workspacePublicApi.GetContainerByIdAsync(key.ContainerId, cancellationToken);
                if (c is not null) containers[key.ContainerId] = c.Slug;
            }
        }

        _ = values;
        return (projects, environments, containers);
    }

    public async Task<int> GetEnvironmentLqaPendingCountAsync(
        Guid projectId,
        Guid environmentId,
        CancellationToken cancellationToken = default)
    {
        var values = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(v => v.ProjectId == projectId
                        && v.EnvironmentId == environmentId
                        && v.LocaleCode != "en-US"
                        && (v.IsOutdated
                            || v.Status == TranslationStatus.AiDraft
                            || v.Status == TranslationStatus.NeedsReview
                            || v.RuleQaFlagsJson != "[]"))
            .Select(v => new { v.Status, v.IsOutdated, v.RuleQaFlagsJson })
            .ToListAsync(cancellationToken);

        return values.Count(v => IsPendingLqa(v.Status, v.IsOutdated, v.RuleQaFlagsJson));
    }

    private static bool IsPendingLqa(TranslationStatus status, bool isOutdated, string ruleQaFlagsJson)
    {
        if (isOutdated || status is TranslationStatus.AiDraft or TranslationStatus.NeedsReview)
        {
            return true;
        }

        if (string.IsNullOrWhiteSpace(ruleQaFlagsJson) || ruleQaFlagsJson == "[]")
        {
            return false;
        }

        try
        {
            var flags = JsonSerializer.Deserialize<RuleQaFlag[]>(ruleQaFlagsJson, JsonOptions);
            return flags is not null && flags.Any(f => f.Severity == RuleQaSeverity.Error);
        }
        catch (JsonException)
        {
            return false;
        }
    }

    private async Task<Dictionary<Guid, string>> LoadPreviousEnUsTextAsync(
        Guid[] enUsValueIds,
        CancellationToken cancellationToken)
    {
        if (enUsValueIds.Length == 0)
        {
            return [];
        }

        var revisions = await dbContext.StaticTextValueRevisions
            .AsNoTracking()
            .Where(r => enUsValueIds.Contains(r.StaticTextValueId))
            .OrderByDescending(r => r.Version)
            .ToListAsync(cancellationToken);

        var result = new Dictionary<Guid, string>();
        foreach (var group in revisions.GroupBy(r => r.StaticTextValueId))
        {
            var previous = group.Skip(1).FirstOrDefault();
            if (previous is not null)
            {
                result[group.Key] = previous.ValueText;
            }
        }

        return result;
    }
}
