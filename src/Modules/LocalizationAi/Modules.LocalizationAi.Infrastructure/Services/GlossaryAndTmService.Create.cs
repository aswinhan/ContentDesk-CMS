namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class GlossaryAndTmService
{
    public async Task<Result<GlossaryEntryDto>> CreateGlossaryTermAsync(
        CreateGlossaryTermRequest request,
        CancellationToken cancellationToken = default)
    {
        var isGlobal = string.Equals(request.Scope, "global", StringComparison.OrdinalIgnoreCase);
        if (isGlobal && !currentUserContext.IsAdmin)
        {
            return Result.Failure<GlossaryEntryDto>(
                Error.Forbidden("Glossary.AdminOnly", "Only Admins can create or edit Global Corporate Base terms."));
        }

        Guid? projectId = null;
        if (!isGlobal)
        {
            if (!Guid.TryParse(request.Scope, out var parsedProjectId))
            {
                return Result.Failure<GlossaryEntryDto>(
                    Error.Validation("Glossary.InvalidScope", "Scope must be 'global' or a valid project GUID."));
            }

            if (!currentUserContext.HasScopeAccess(parsedProjectId, null))
            {
                return Result.Failure<GlossaryEntryDto>(
                    Error.Forbidden("Auth.ScopeForbidden", "Project is outside your RBAC scope."));
            }

            projectId = parsedProjectId;
        }

        var ruleType = ParseRuleType(request.RuleType);
        var trimmedTerm = request.Term.Trim();

        var duplicateExists = await dbContext.GlossaryTerms
            .AsNoTracking()
            .AnyAsync(g => g.ProjectId == projectId && g.TermText == trimmedTerm && g.RuleType == ruleType, cancellationToken);
        if (duplicateExists)
        {
            return Result.Failure<GlossaryEntryDto>(
                Error.Conflict("Glossary.DuplicateTerm", $"Glossary term '{trimmedTerm}' already exists in this scope."));
        }

        var equivalents = request.Equivalents is not null
            ? new Dictionary<string, string>(request.Equivalents, StringComparer.OrdinalIgnoreCase)
            : new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        if (equivalents.Count == 0 && !string.IsNullOrWhiteSpace(request.PreferredTranslation) && ruleType != GlossaryRuleType.Forbidden)
        {
            equivalents["de-DE"] = request.PreferredTranslation.Trim();
        }

        var forbiddenReplacement = ruleType == GlossaryRuleType.Forbidden ? request.PreferredTranslation?.Trim() : null;
        var entity = GlossaryTerm.Create(
            Guid.NewGuid(),
            isGlobal ? GlossaryScopeType.Global : GlossaryScopeType.ProjectOverride,
            projectId, trimmedTerm, ruleType,
            JsonSerializer.Serialize(equivalents, JsonOptions),
            forbiddenReplacement, request.Domain ?? "General", timeProvider.GetUtcNow());

        dbContext.GlossaryTerms.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        await glossaryCache.EvictAsync(projectId, cancellationToken);

        var projectNames = new Dictionary<Guid, string>();
        if (projectId.HasValue)
        {
            projectNames[projectId.Value] = await catalogAiApi.ResolveProjectNameAsync(projectId.Value, cancellationToken) ?? "Project";
        }

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, projectId, projectId.HasValue ? projectNames.GetValueOrDefault(projectId.Value) : "Global",
                null, "Platform", null, "GLOSSARY_TERM_CREATED", trimmedTerm, "—",
                $"{ruleType} ({equivalents.Count} locales)",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(MapGlossaryDto(entity, projectNames, new HashSet<string>(StringComparer.Ordinal)));
    }
}
