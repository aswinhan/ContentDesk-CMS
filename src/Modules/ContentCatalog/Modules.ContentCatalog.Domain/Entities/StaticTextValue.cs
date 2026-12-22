using Modules.ContentCatalog.Domain.Services;

namespace Modules.ContentCatalog.Domain.Entities;

public sealed class StaticTextValue : AuditableEntity
{
    private StaticTextValue()
    {
    }

    public Guid StaticTextKeyId { get; private set; }
    public Guid ProjectId { get; private set; }
    public Guid EnvironmentId { get; private set; }
    public string LocaleCode { get; private set; } = string.Empty;
    public string ValueText { get; private set; } = string.Empty;
    public byte[] ValueHash { get; private set; } = new byte[32];
    public TranslationStatus Status { get; private set; }
    public byte? ConfidenceScore { get; private set; }
    public string RuleQaFlagsJson { get; private set; } = "[]";
    public bool IsOutdated { get; private set; }
    public int Version { get; private set; } = 1;
    public byte[] RowVersion { get; private set; } = [];
    public Guid? UpdatedByUserId { get; private set; }

    public static StaticTextValue Create(
        Guid id,
        Guid staticTextKeyId,
        Guid projectId,
        Guid environmentId,
        string localeCode,
        string valueText,
        TranslationStatus status,
        byte? confidenceScore,
        string ruleQaFlagsJson,
        Guid? updatedByUserId,
        DateTimeOffset utcNow,
        bool isOutdated = false,
        int version = 1)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(staticTextKeyId);
        Guard.AgainstDefaultGuid(projectId);
        Guard.AgainstDefaultGuid(environmentId);
        Guard.AgainstNullOrWhiteSpace(localeCode);

        var normalizedValue = valueText ?? string.Empty;
        return new StaticTextValue
        {
            Id = id,
            StaticTextKeyId = staticTextKeyId,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            LocaleCode = localeCode.Trim(),
            ValueText = normalizedValue,
            ValueHash = CatalogHashHelper.ComputeSha256Bytes(normalizedValue),
            Status = status,
            ConfidenceScore = confidenceScore,
            RuleQaFlagsJson = string.IsNullOrWhiteSpace(ruleQaFlagsJson) ? "[]" : ruleQaFlagsJson,
            IsOutdated = isOutdated,
            Version = version,
            UpdatedByUserId = updatedByUserId,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public void UpdateTranslation(
        string valueText,
        TranslationStatus status,
        byte? confidenceScore,
        string ruleQaFlagsJson,
        bool isOutdated,
        Guid? updatedByUserId,
        DateTimeOffset utcNow)
    {
        var normalizedValue = valueText ?? string.Empty;
        ValueText = normalizedValue;
        ValueHash = CatalogHashHelper.ComputeSha256Bytes(normalizedValue);
        Status = status;
        ConfidenceScore = confidenceScore;
        RuleQaFlagsJson = string.IsNullOrWhiteSpace(ruleQaFlagsJson) ? "[]" : ruleQaFlagsJson;
        IsOutdated = isOutdated;
        Version += 1;
        UpdatedByUserId = updatedByUserId;
        UpdatedAtUtc = utcNow;
    }

    public void MarkOutdated(string ruleQaFlagsJson, DateTimeOffset utcNow)
    {
        IsOutdated = true;
        RuleQaFlagsJson = string.IsNullOrWhiteSpace(ruleQaFlagsJson) ? "[]" : ruleQaFlagsJson;
        UpdatedAtUtc = utcNow;
    }

    public void SoftDelete(string deletedBy, DateTimeOffset utcNow)
    {
        IsDeleted = true;
        DeletedBy = deletedBy;
        DeletedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
    }
}

public sealed class StaticTextValueRevision : Entity
{
    private StaticTextValueRevision()
    {
    }

    public Guid StaticTextValueId { get; private set; }
    public int Version { get; private set; }
    public string ValueText { get; private set; } = string.Empty;
    public TranslationStatus Status { get; private set; }
    public Guid? ChangedByUserId { get; private set; }
    public RevisionActorType ChangedByActorType { get; private set; }
    public string? ChangeReason { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static StaticTextValueRevision Create(
        Guid id,
        Guid staticTextValueId,
        int version,
        string valueText,
        TranslationStatus status,
        Guid? changedByUserId,
        RevisionActorType changedByActorType,
        string? changeReason,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(staticTextValueId);

        return new StaticTextValueRevision
        {
            Id = id,
            StaticTextValueId = staticTextValueId,
            Version = version,
            ValueText = valueText ?? string.Empty,
            Status = status,
            ChangedByUserId = changedByUserId,
            ChangedByActorType = changedByActorType,
            ChangeReason = string.IsNullOrWhiteSpace(changeReason) ? null : changeReason.Trim(),
            CreatedAtUtc = utcNow
        };
    }
}
