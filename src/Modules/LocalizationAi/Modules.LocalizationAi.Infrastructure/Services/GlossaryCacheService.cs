namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed class GlossaryCacheService(
    LocalizationAiDbContext dbContext,
    HybridCache hybridCache)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<AhoCorasickGlossaryMatcher> GetMatcherAsync(
        Guid projectId,
        string targetLocale,
        CancellationToken cancellationToken = default)
    {
        var cacheKey = $"glossary:specs:{projectId:N}:{targetLocale.ToLowerInvariant()}";
        var specs = await hybridCache.GetOrCreateAsync(
            cacheKey,
            async cancel =>
            {
                var terms = await dbContext.GlossaryTerms
                    .AsNoTracking()
                    .Where(t => t.IsActive && (t.ProjectId == null || t.ProjectId == projectId))
                    .ToListAsync(cancel);

                var list = new List<GlossaryRuleSpec>(terms.Count);
                foreach (var term in terms)
                {
                    var map = ParseTranslations(term.ApprovedTranslationsJson);
                    var approvedForLocale = map.TryGetValue(targetLocale, out var exactVal)
                        ? exactVal
                        : map.FirstOrDefault(kv => string.Equals(kv.Key, targetLocale, StringComparison.OrdinalIgnoreCase)).Value;

                    list.Add(new GlossaryRuleSpec(
                        term.Id,
                        term.TermText,
                        term.RuleType,
                        term.ScopeType == GlossaryScopeType.ProjectOverride,
                        approvedForLocale,
                        term.ForbiddenReplacement));
                }

                return list.ToArray();
            },
            tags: ["glossary:global", $"glossary:project:{projectId:N}"],
            cancellationToken: cancellationToken);

        return new AhoCorasickGlossaryMatcher(specs);
    }

    public async Task EvictAsync(Guid? projectId, CancellationToken cancellationToken = default)
    {
        if (projectId is null)
        {
            await hybridCache.RemoveByTagAsync("glossary:global", cancellationToken);
        }
        else
        {
            await hybridCache.RemoveByTagAsync($"glossary:project:{projectId.Value:N}", cancellationToken);
        }
    }

    private static Dictionary<string, string> ParseTranslations(string json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        }

        try
        {
            var parsed = JsonSerializer.Deserialize<Dictionary<string, string>>(json, JsonOptions);
            return parsed is not null
                ? new Dictionary<string, string>(parsed, StringComparer.OrdinalIgnoreCase)
                : new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        }
        catch (JsonException)
        {
            return new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        }
    }
}
