namespace Modules.Delivery.Domain.Entities;

public enum TokenScopeType
{
    ProductionAlias = 0,
    ExplicitEnvironment = 1
}

public enum TokenAccessMode
{
    ReadOnly = 0,
    ReadWrite = 1
}

public sealed class ApiAccessToken : Entity
{
    private ApiAccessToken()
    {
    }

    public string Name { get; private set; } = string.Empty;
    public Guid ProjectId { get; private set; }
    public TokenScopeType ScopeType { get; private set; }
    public Guid? TargetEnvironmentId { get; private set; }
    public string EnvironmentNameSnapshot { get; private set; } = string.Empty;
    public TokenAccessMode AccessMode { get; private set; }
    public string TokenPrefix { get; private set; } = string.Empty;
    public string MaskedPreview { get; private set; } = string.Empty;
    public byte[] TokenHash { get; private set; } = new byte[32];
    public long HitCount { get; private set; }
    public DateTimeOffset? LastUsedAtUtc { get; private set; }
    public bool IsRevoked { get; private set; }
    public DateTimeOffset? RevokedAtUtc { get; private set; }
    public Guid? CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static ApiAccessToken Create(
        Guid id,
        string name,
        Guid projectId,
        TokenScopeType scopeType,
        Guid? targetEnvironmentId,
        string environmentNameSnapshot,
        TokenAccessMode accessMode,
        string tokenPrefix,
        string maskedPreview,
        byte[] tokenHash,
        Guid? createdByUserId,
        DateTimeOffset utcNow,
        long initialHitCount = 0)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(name);
        Guard.AgainstDefaultGuid(projectId);
        Guard.AgainstNullOrWhiteSpace(environmentNameSnapshot);
        Guard.AgainstNullOrWhiteSpace(tokenPrefix);
        Guard.AgainstNullOrWhiteSpace(maskedPreview);

        if (tokenHash is not { Length: 32 })
        {
            throw new ArgumentException("TokenHash must be 32 bytes.", nameof(tokenHash));
        }

        return new ApiAccessToken
        {
            Id = id,
            Name = name.Trim(),
            ProjectId = projectId,
            ScopeType = scopeType,
            TargetEnvironmentId = targetEnvironmentId,
            EnvironmentNameSnapshot = environmentNameSnapshot.Trim(),
            AccessMode = accessMode,
            TokenPrefix = tokenPrefix.Trim(),
            MaskedPreview = maskedPreview.Trim(),
            TokenHash = tokenHash,
            HitCount = Math.Max(0, initialHitCount),
            CreatedByUserId = createdByUserId,
            CreatedAtUtc = utcNow
        };
    }

    public void Revoke(DateTimeOffset utcNow)
    {
        if (IsRevoked)
        {
            return;
        }

        IsRevoked = true;
        RevokedAtUtc = utcNow;
    }

    public void RecordHits(long hitDelta, DateTimeOffset lastUsedAtUtc)
    {
        if (hitDelta > 0)
        {
            HitCount += hitDelta;
        }

        if (!LastUsedAtUtc.HasValue || lastUsedAtUtc > LastUsedAtUtc.Value)
        {
            LastUsedAtUtc = lastUsedAtUtc;
        }
    }

    public static byte[] ComputeSha256Hash(string rawToken) =>
        SHA256.HashData(Encoding.UTF8.GetBytes(rawToken ?? string.Empty));
}
