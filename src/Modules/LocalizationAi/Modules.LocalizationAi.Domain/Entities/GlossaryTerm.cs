namespace Modules.LocalizationAi.Domain.Entities;

public enum GlossaryScopeType
{
    Global = 0,
    ProjectOverride = 1
}

public enum GlossaryRuleType
{
    NonTranslatable = 0,
    Forbidden = 1,
    ApprovedEquivalent = 2,
    ProtectedSymbol = 3
}

public sealed class GlossaryTerm : AuditableEntity
{
    private GlossaryTerm()
    {
    }

    public GlossaryScopeType ScopeType { get; private set; }
    public Guid? ProjectId { get; private set; }
    public string TermText { get; private set; } = string.Empty;
    public GlossaryRuleType RuleType { get; private set; }
    public string ApprovedTranslationsJson { get; private set; } = "{}";
    public string? ForbiddenReplacement { get; private set; }
    public string Domain { get; private set; } = "General";
    public int UsageCount { get; private set; }
    public bool IsActive { get; private set; } = true;

    public static GlossaryTerm Create(
        Guid id,
        GlossaryScopeType scopeType,
        Guid? projectId,
        string termText,
        GlossaryRuleType ruleType,
        string approvedTranslationsJson,
        string? forbiddenReplacement,
        string domain,
        DateTimeOffset utcNow,
        int usageCount = 0,
        bool isActive = true)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(termText);

        if (scopeType == GlossaryScopeType.Global && projectId is not null)
        {
            throw new ArgumentException("Global glossary terms must have null ProjectId.", nameof(projectId));
        }

        if (scopeType == GlossaryScopeType.ProjectOverride && (projectId is null || projectId == Guid.Empty))
        {
            throw new ArgumentException("ProjectOverride glossary terms require a valid ProjectId.", nameof(projectId));
        }

        return new GlossaryTerm
        {
            Id = id,
            ScopeType = scopeType,
            ProjectId = projectId,
            TermText = termText.Trim(),
            RuleType = ruleType,
            ApprovedTranslationsJson = string.IsNullOrWhiteSpace(approvedTranslationsJson) ? "{}" : approvedTranslationsJson,
            ForbiddenReplacement = string.IsNullOrWhiteSpace(forbiddenReplacement) ? null : forbiddenReplacement.Trim(),
            Domain = string.IsNullOrWhiteSpace(domain) ? "General" : domain.Trim(),
            UsageCount = Math.Max(0, usageCount),
            IsActive = isActive,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public void Update(
        bool? isActive,
        string? approvedTranslationsJson,
        string? forbiddenReplacement,
        string? domain,
        DateTimeOffset utcNow)
    {
        if (isActive.HasValue)
        {
            IsActive = isActive.Value;
        }

        if (!string.IsNullOrWhiteSpace(approvedTranslationsJson))
        {
            ApprovedTranslationsJson = approvedTranslationsJson;
        }

        if (forbiddenReplacement is not null)
        {
            ForbiddenReplacement = string.IsNullOrWhiteSpace(forbiddenReplacement) ? null : forbiddenReplacement.Trim();
        }

        if (!string.IsNullOrWhiteSpace(domain))
        {
            Domain = domain.Trim();
        }

        UpdatedAtUtc = utcNow;
    }

    public void IncrementUsage(int delta = 1)
    {
        if (delta > 0)
        {
            UsageCount += delta;
        }
    }
}
