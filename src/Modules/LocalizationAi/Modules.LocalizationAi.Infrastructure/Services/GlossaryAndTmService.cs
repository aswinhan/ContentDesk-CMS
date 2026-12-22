namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class GlossaryAndTmService(
    LocalizationAiDbContext dbContext,
    GlossaryCacheService glossaryCache,
    IContentCatalogAiApi catalogAiApi,
    ICurrentUserContext currentUserContext,
    IActivityAuditPublicApi auditApi,
    TimeProvider timeProvider) : IGlossaryAndTmService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<Result<GlossaryListResponseDto>> GetGlossaryAsync(
        string? projectId,
        string? filter,
        string? search,
        CancellationToken cancellationToken = default)
    {
        Guid? scopedProjectId = null;
        if (!string.IsNullOrWhiteSpace(projectId) &&
            !string.Equals(projectId, "all", StringComparison.OrdinalIgnoreCase) &&
            Guid.TryParse(projectId, out var parsedProj))
        {
            if (!currentUserContext.HasScopeAccess(parsedProj, null))
            {
                return Result.Failure<GlossaryListResponseDto>(
                    Error.Forbidden("Auth.ScopeForbidden", "Project is outside your RBAC scope."));
            }

            scopedProjectId = parsedProj;
        }

        var isAdmin = currentUserContext.IsAdmin;
        var query = dbContext.GlossaryTerms.AsNoTracking().AsQueryable();
        query = scopedProjectId.HasValue
            ? query.Where(g => g.ProjectId == null || g.ProjectId == scopedProjectId.Value)
            : isAdmin
                ? query
                : query.Where(g => g.ProjectId == null || currentUserContext.AccessibleProjectIds.Contains(g.ProjectId.Value));

        var terms = await query.OrderBy(g => g.TermText).ToListAsync(cancellationToken);

        var projectNames = new Dictionary<Guid, string>();
        foreach (var pid in terms.Where(t => t.ProjectId.HasValue).Select(t => t.ProjectId!.Value).Distinct())
        {
            projectNames[pid] = await catalogAiApi.ResolveProjectNameAsync(pid, cancellationToken) ?? "Project";
        }

        var overrideSet = terms
            .Where(t => t.ProjectId.HasValue && t.IsActive && (!scopedProjectId.HasValue || t.ProjectId == scopedProjectId))
            .Select(t => t.TermText.ToLowerInvariant())
            .ToHashSet(StringComparer.Ordinal);

        IEnumerable<GlossaryTerm> filtered = terms;
        var normFilter = (filter ?? "all").Trim().ToLowerInvariant();
        if (normFilter == "global") filtered = filtered.Where(g => g.ScopeType == GlossaryScopeType.Global);
        else if (normFilter == "override") filtered = filtered.Where(g => g.ScopeType == GlossaryScopeType.ProjectOverride);
        else if (normFilter == "non_translatable") filtered = filtered.Where(g => g.RuleType == GlossaryRuleType.NonTranslatable);
        else if (normFilter == "forbidden") filtered = filtered.Where(g => g.RuleType == GlossaryRuleType.Forbidden);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termQuery = search.Trim();
            filtered = filtered.Where(g =>
                g.TermText.Contains(termQuery, StringComparison.OrdinalIgnoreCase) ||
                (g.ForbiddenReplacement?.Contains(termQuery, StringComparison.OrdinalIgnoreCase) ?? false) ||
                g.ApprovedTranslationsJson.Contains(termQuery, StringComparison.OrdinalIgnoreCase));
        }

        var items = filtered.Select(g => MapGlossaryDto(g, projectNames, overrideSet)).ToArray();
        var totalGlossary = await dbContext.GlossaryTerms.AsNoTracking().CountAsync(cancellationToken);
        var totalTm = await dbContext.TranslationMemoryEntries.AsNoTracking().CountAsync(cancellationToken);

        return Result.Success(new GlossaryListResponseDto(items, new GlossarySummaryDto(totalGlossary, totalTm)));
    }
}
