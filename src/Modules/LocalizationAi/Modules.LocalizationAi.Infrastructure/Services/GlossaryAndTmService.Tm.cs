namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class GlossaryAndTmService
{
    public async Task<Result<TmListResponseDto>> GetTranslationMemoryAsync(
        string? projectId,
        string? search,
        string? targetLocale,
        CancellationToken cancellationToken = default)
    {
        Guid? scopedProjectId = null;
        if (!string.IsNullOrWhiteSpace(projectId) &&
            !string.Equals(projectId, "all", StringComparison.OrdinalIgnoreCase) &&
            Guid.TryParse(projectId, out var parsedProj))
        {
            if (!currentUserContext.HasScopeAccess(parsedProj, null))
            {
                return Result.Failure<TmListResponseDto>(
                    Error.Forbidden("Auth.ScopeForbidden", "Project is outside your RBAC scope."));
            }

            scopedProjectId = parsedProj;
        }

        var isAdmin = currentUserContext.IsAdmin;
        var query = dbContext.TranslationMemoryEntries.AsNoTracking().AsQueryable();
        query = scopedProjectId.HasValue
            ? query.Where(t => t.ProjectId == null || t.ProjectId == scopedProjectId.Value)
            : isAdmin
                ? query
                : query.Where(t => t.ProjectId == null || currentUserContext.AccessibleProjectIds.Contains(t.ProjectId.Value));

        if (!string.IsNullOrWhiteSpace(targetLocale) && !string.Equals(targetLocale, "all", StringComparison.OrdinalIgnoreCase))
        {
            var loc = targetLocale.Trim();
            query = query.Where(t => t.TargetLocale == loc);
        }

        var rows = await query
            .OrderByDescending(t => t.UsageCount)
            .ThenByDescending(t => t.ApprovedAtUtc)
            .ToListAsync(cancellationToken);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termSearch = search.Trim();
            rows = rows.Where(t =>
                t.SourceText.Contains(termSearch, StringComparison.OrdinalIgnoreCase) ||
                t.ApprovedTargetText.Contains(termSearch, StringComparison.OrdinalIgnoreCase) ||
                t.TargetLocale.Contains(termSearch, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        var projectNames = new Dictionary<Guid, string>();
        foreach (var pid in rows.Where(r => r.ProjectId.HasValue).Select(r => r.ProjectId!.Value).Distinct())
        {
            projectNames[pid] = await catalogAiApi.ResolveProjectNameAsync(pid, cancellationToken) ?? "Project";
        }

        var items = rows.Select(t => new TmEntryDto(
            t.Id.ToString("D"),
            t.SourceText,
            t.TargetLocale,
            t.ApprovedTargetText,
            t.ProjectId?.ToString("D") ?? "global",
            t.ProjectId.HasValue ? $"{projectNames.GetValueOrDefault(t.ProjectId.Value, "Project")} Override" : "Global Corporate Base",
            t.UsageCount,
            t.ApprovedByName,
            t.ApprovedAtUtc.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture))).ToArray();

        return Result.Success(new TmListResponseDto(items));
    }
}
