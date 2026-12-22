using Modules.ContentCatalog.Domain.Services;

namespace Modules.ContentCatalog.Domain.Entities;

public enum ContentFormatMode
{
    PlainText = 0,
    SanitizedHtml = 1
}

public enum TranslationStatus
{
    Missing = 0,
    AiDraft = 1,
    NeedsReview = 2,
    Approved = 3,
    Published = 4
}

public enum RevisionActorType
{
    Human = 0,
    AiEngine = 1,
    ApiToken = 2,
    System = 3
}

public sealed class StaticTextKey : AuditableEntity
{
    private StaticTextKey()
    {
    }

    public Guid ProjectId { get; private set; }
    public Guid EnvironmentId { get; private set; }
    public Guid ContainerId { get; private set; }
    public string KeyIdentifier { get; private set; } = string.Empty;
    public string? ContextNotes { get; private set; }
    public int? MaxCharacterLimit { get; private set; }
    public ContentFormatMode FormatMode { get; private set; }
    public string ProtectedTokensJson { get; private set; } = "[]";
    public byte[] SourceValueHash { get; private set; } = new byte[32];
    public byte[] RowVersion { get; private set; } = [];

    public static StaticTextKey Create(
        Guid id,
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string keyIdentifier,
        string? contextNotes,
        int? maxCharacterLimit,
        ContentFormatMode formatMode,
        string protectedTokensJson,
        string enUsValue,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(projectId);
        Guard.AgainstDefaultGuid(environmentId);
        Guard.AgainstDefaultGuid(containerId);
        Guard.AgainstNullOrWhiteSpace(keyIdentifier);
        Guard.AgainstNullOrWhiteSpace(enUsValue);

        return new StaticTextKey
        {
            Id = id,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            ContainerId = containerId,
            KeyIdentifier = keyIdentifier.Trim(),
            ContextNotes = string.IsNullOrWhiteSpace(contextNotes) ? null : contextNotes.Trim(),
            MaxCharacterLimit = maxCharacterLimit,
            FormatMode = formatMode,
            ProtectedTokensJson = string.IsNullOrWhiteSpace(protectedTokensJson) ? "[]" : protectedTokensJson,
            SourceValueHash = CatalogHashHelper.ComputeSha256Bytes(enUsValue),
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public bool UpdateMetadataAndSourceHash(
        string? contextNotes,
        int? maxCharacterLimit,
        ContentFormatMode formatMode,
        string protectedTokensJson,
        string enUsValue,
        DateTimeOffset utcNow)
    {
        Guard.AgainstNullOrWhiteSpace(enUsValue);

        var nextHash = CatalogHashHelper.ComputeSha256Bytes(enUsValue);
        var sourceChanged = !SourceValueHash.AsSpan().SequenceEqual(nextHash);

        ContextNotes = string.IsNullOrWhiteSpace(contextNotes) ? null : contextNotes.Trim();
        MaxCharacterLimit = maxCharacterLimit;
        FormatMode = formatMode;
        ProtectedTokensJson = string.IsNullOrWhiteSpace(protectedTokensJson) ? "[]" : protectedTokensJson;
        SourceValueHash = nextHash;
        UpdatedAtUtc = utcNow;

        return sourceChanged;
    }

    public void SoftDelete(string deletedBy, DateTimeOffset utcNow)
    {
        IsDeleted = true;
        DeletedBy = deletedBy;
        DeletedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
    }
}
