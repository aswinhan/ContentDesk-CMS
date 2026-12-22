namespace Modules.LocalizationAi.Domain.Entities;

public sealed class TranslationMemoryEntry : Entity
{
    private TranslationMemoryEntry()
    {
    }

    public GlossaryScopeType ScopeType { get; private set; }
    public Guid? ProjectId { get; private set; }
    public string SourceLocale { get; private set; } = "en-US";
    public string TargetLocale { get; private set; } = string.Empty;
    public byte[] SourceTextHash { get; private set; } = new byte[32];
    public string SourceText { get; private set; } = string.Empty;
    public string ApprovedTargetText { get; private set; } = string.Empty;
    public int UsageCount { get; private set; }
    public Guid? ApprovedByUserId { get; private set; }
    public string ApprovedByName { get; private set; } = "System";
    public DateTimeOffset ApprovedAtUtc { get; private set; }

    public static TranslationMemoryEntry Create(
        Guid id,
        GlossaryScopeType scopeType,
        Guid? projectId,
        string sourceLocale,
        string targetLocale,
        byte[] sourceTextHash,
        string sourceText,
        string approvedTargetText,
        Guid? approvedByUserId,
        string approvedByName,
        DateTimeOffset utcNow,
        int usageCount = 1)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(sourceLocale);
        Guard.AgainstNullOrWhiteSpace(targetLocale);
        Guard.AgainstNullOrWhiteSpace(sourceText);
        Guard.AgainstNullOrWhiteSpace(approvedTargetText);

        if (sourceTextHash is not { Length: 32 })
        {
            throw new ArgumentException("SourceTextHash must be 32 bytes.", nameof(sourceTextHash));
        }

        return new TranslationMemoryEntry
        {
            Id = id,
            ScopeType = scopeType,
            ProjectId = projectId,
            SourceLocale = sourceLocale.Trim(),
            TargetLocale = targetLocale.Trim(),
            SourceTextHash = sourceTextHash,
            SourceText = sourceText,
            ApprovedTargetText = approvedTargetText,
            UsageCount = Math.Max(1, usageCount),
            ApprovedByUserId = approvedByUserId,
            ApprovedByName = string.IsNullOrWhiteSpace(approvedByName) ? "Reviewer" : approvedByName.Trim(),
            ApprovedAtUtc = utcNow
        };
    }

    public void RecordApprovalOrReuse(
        string approvedTargetText,
        Guid? approvedByUserId,
        string approvedByName,
        DateTimeOffset utcNow)
    {
        ApprovedTargetText = approvedTargetText;
        ApprovedByUserId = approvedByUserId;
        if (!string.IsNullOrWhiteSpace(approvedByName))
        {
            ApprovedByName = approvedByName.Trim();
        }

        ApprovedAtUtc = utcNow;
        UsageCount += 1;
    }

    public void IncrementReuse() => UsageCount += 1;
}
