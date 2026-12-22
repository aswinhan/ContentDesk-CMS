namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class GlossaryAndTmService
{
    public async Task<Result<GlossaryEntryDto>> UpdateGlossaryTermAsync(
        Guid termId,
        UpdateGlossaryTermRequest request,
        CancellationToken cancellationToken = default)
    {
        var entity = await dbContext.GlossaryTerms.FirstOrDefaultAsync(g => g.Id == termId, cancellationToken);
        if (entity is null)
        {
            return Result.Failure<GlossaryEntryDto>(Error.NotFound("Glossary.NotFound", "Glossary term was not found."));
        }

        if (entity.ScopeType == GlossaryScopeType.Global && !currentUserContext.IsAdmin)
        {
            return Result.Failure<GlossaryEntryDto>(
                Error.Forbidden("Glossary.AdminOnly", "Only Admins can modify Global Corporate Base terms."));
        }

        if (entity.ProjectId.HasValue && !currentUserContext.HasScopeAccess(entity.ProjectId, null))
        {
            return Result.Failure<GlossaryEntryDto>(
                Error.Forbidden("Auth.ScopeForbidden", "Project is outside your RBAC scope."));
        }

        var nextJson = request.Equivalents is not null
            ? JsonSerializer.Serialize(request.Equivalents, JsonOptions)
            : null;

        var nextReplacement = entity.RuleType == GlossaryRuleType.Forbidden && request.PreferredTranslation is not null
            ? request.PreferredTranslation
            : null;

        entity.Update(request.Enabled, nextJson, nextReplacement, request.Domain, timeProvider.GetUtcNow());
        await dbContext.SaveChangesAsync(cancellationToken);
        await glossaryCache.EvictAsync(entity.ProjectId, cancellationToken);

        var projectNames = new Dictionary<Guid, string>();
        if (entity.ProjectId.HasValue)
        {
            projectNames[entity.ProjectId.Value] = await catalogAiApi.ResolveProjectNameAsync(entity.ProjectId.Value, cancellationToken) ?? "Project";
        }

        return Result.Success(MapGlossaryDto(entity, projectNames, new HashSet<string>(StringComparer.Ordinal)));
    }

    private static GlossaryEntryDto MapGlossaryDto(
        GlossaryTerm term,
        Dictionary<Guid, string> projectNames,
        HashSet<string> overrideTerms)
    {
        Dictionary<string, string> equivalents;
        try
        {
            equivalents = JsonSerializer.Deserialize<Dictionary<string, string>>(term.ApprovedTranslationsJson, JsonOptions)
                          ?? new Dictionary<string, string>();
        }
        catch (JsonException)
        {
            equivalents = new Dictionary<string, string>();
        }

        var preferred = term.RuleType == GlossaryRuleType.Forbidden
            ? term.ForbiddenReplacement ?? string.Empty
            : term.RuleType is GlossaryRuleType.NonTranslatable or GlossaryRuleType.ProtectedSymbol
                ? term.TermText
                : equivalents.Values.FirstOrDefault() ?? term.TermText;

        var ruleTypeStr = term.RuleType switch
        {
            GlossaryRuleType.NonTranslatable => "non_translatable",
            GlossaryRuleType.ProtectedSymbol => "protected_symbol",
            GlossaryRuleType.Forbidden => "forbidden",
            _ => "approved_equivalent"
        };

        var scopeLabel = term.ProjectId.HasValue
            ? $"{projectNames.GetValueOrDefault(term.ProjectId.Value, "Project")} Override"
            : "Global Corporate Base";

        return new GlossaryEntryDto(
            term.Id.ToString("D"), term.TermText, "ALL", preferred,
            term.RuleType == GlossaryRuleType.Forbidden, term.Domain, ruleTypeStr,
            term.ProjectId?.ToString("D") ?? "global", scopeLabel, equivalents,
            term.UsageCount, term.IsActive,
            term.ScopeType == GlossaryScopeType.Global && overrideTerms.Contains(term.TermText.ToLowerInvariant()));
    }

    private static GlossaryRuleType ParseRuleType(string raw) =>
        (raw ?? string.Empty).Trim().ToLowerInvariant() switch
        {
            "non_translatable" or "nontranslatable" => GlossaryRuleType.NonTranslatable,
            "protected_symbol" or "protectedsymbol" => GlossaryRuleType.ProtectedSymbol,
            "forbidden" => GlossaryRuleType.Forbidden,
            _ => GlossaryRuleType.ApprovedEquivalent
        };
}
