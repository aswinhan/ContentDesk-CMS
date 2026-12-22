namespace Modules.IdentityAccess.Domain.Entities;

public sealed class RefreshToken : Entity
{
    private RefreshToken()
    {
    }

    public byte[] TokenHash { get; private set; } = [];
    public Guid UserId { get; private set; }
    public Guid FamilyId { get; private set; }
    public DateTimeOffset ExpiresAtUtc { get; private set; }
    public DateTimeOffset? RevokedAtUtc { get; private set; }
    public Guid? ReplacedByTokenId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public bool IsRevoked => RevokedAtUtc.HasValue;

    public static RefreshToken Create(
        Guid id,
        byte[] tokenHash,
        Guid userId,
        Guid familyId,
        DateTimeOffset expiresAtUtc,
        DateTimeOffset createdAtUtc)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(userId);
        Guard.AgainstDefaultGuid(familyId);
        if (tokenHash is null || tokenHash.Length != 32)
        {
            throw new ArgumentException("TokenHash must be a 32-byte SHA-256 hash.", nameof(tokenHash));
        }

        return new RefreshToken
        {
            Id = id,
            TokenHash = tokenHash,
            UserId = userId,
            FamilyId = familyId,
            ExpiresAtUtc = expiresAtUtc.ToUniversalTime(),
            CreatedAtUtc = createdAtUtc.ToUniversalTime()
        };
    }

    public void Revoke(DateTimeOffset revokedAtUtc, Guid? replacedByTokenId = null)
    {
        if (!RevokedAtUtc.HasValue)
        {
            RevokedAtUtc = revokedAtUtc.ToUniversalTime();
        }

        if (replacedByTokenId.HasValue)
        {
            ReplacedByTokenId = replacedByTokenId;
        }
    }
}

public sealed class UserAccessScope : Entity
{
    private UserAccessScope()
    {
    }

    public Guid UserId { get; private set; }
    public Guid ProjectId { get; private set; }
    public Guid? EnvironmentId { get; private set; }
    public Guid? ContainerId { get; private set; }
    public string? LocaleCode { get; private set; }
    public string ContainerSelection { get; private set; } = "All Containers";
    public string LocaleSelection { get; private set; } = "All Locales";

    public static UserAccessScope Create(
        Guid id,
        Guid userId,
        Guid projectId,
        Guid? environmentId,
        Guid? containerId = null,
        string? localeCode = null,
        string? containerSelection = null,
        string? localeSelection = null)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(userId);
        Guard.AgainstDefaultGuid(projectId);

        return new UserAccessScope
        {
            Id = id,
            UserId = userId,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            ContainerId = containerId,
            LocaleCode = string.IsNullOrWhiteSpace(localeCode) ? null : localeCode.Trim(),
            ContainerSelection = string.IsNullOrWhiteSpace(containerSelection) ? "All Containers" : containerSelection.Trim(),
            LocaleSelection = string.IsNullOrWhiteSpace(localeSelection) ? "All Locales" : localeSelection.Trim()
        };
    }
}

public sealed class UserPermissionOverride
{
    private UserPermissionOverride()
    {
    }

    public Guid UserId { get; private set; }
    public Guid PermissionId { get; private set; }
    public bool IsAllowed { get; private set; }
    public Guid UpdatedByUserId { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static UserPermissionOverride Create(
        Guid userId,
        Guid permissionId,
        bool isAllowed,
        Guid updatedByUserId,
        DateTimeOffset updatedAtUtc)
    {
        Guard.AgainstDefaultGuid(userId);
        Guard.AgainstDefaultGuid(permissionId);
        Guard.AgainstDefaultGuid(updatedByUserId);

        return new UserPermissionOverride
        {
            UserId = userId,
            PermissionId = permissionId,
            IsAllowed = isAllowed,
            UpdatedByUserId = updatedByUserId,
            UpdatedAtUtc = updatedAtUtc.ToUniversalTime()
        };
    }

    public void Update(bool isAllowed, Guid updatedByUserId, DateTimeOffset updatedAtUtc)
    {
        Guard.AgainstDefaultGuid(updatedByUserId);
        IsAllowed = isAllowed;
        UpdatedByUserId = updatedByUserId;
        UpdatedAtUtc = updatedAtUtc.ToUniversalTime();
    }
}