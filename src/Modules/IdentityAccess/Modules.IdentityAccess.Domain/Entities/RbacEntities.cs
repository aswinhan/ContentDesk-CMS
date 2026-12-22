namespace Modules.IdentityAccess.Domain.Entities;

public sealed class RoleDefinition : Entity
{
    private RoleDefinition()
    {
    }

    public string RoleCode { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public string Tone { get; private set; } = "neutral";

    public static RoleDefinition Create(
        Guid id,
        string roleCode,
        string name,
        string description,
        string tone)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(roleCode);
        Guard.AgainstNullOrWhiteSpace(name);

        return new RoleDefinition
        {
            Id = id,
            RoleCode = roleCode.Trim(),
            Name = name.Trim(),
            Description = description?.Trim() ?? string.Empty,
            Tone = string.IsNullOrWhiteSpace(tone) ? "neutral" : tone.Trim()
        };
    }
}

public sealed class PermissionDefinition : Entity
{
    private PermissionDefinition()
    {
    }

    public string PermissionKey { get; private set; } = string.Empty;
    public string Label { get; private set; } = string.Empty;
    public string CategoryGroup { get; private set; } = string.Empty;
    public bool IsLockedToAdmin { get; private set; }
    public bool IsLockedToAdminOrManager { get; private set; }

    public static PermissionDefinition Create(
        Guid id,
        string permissionKey,
        string label,
        string categoryGroup,
        bool isLockedToAdmin,
        bool isLockedToAdminOrManager)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(permissionKey);
        Guard.AgainstNullOrWhiteSpace(label);
        Guard.AgainstNullOrWhiteSpace(categoryGroup);

        return new PermissionDefinition
        {
            Id = id,
            PermissionKey = permissionKey.Trim(),
            Label = label.Trim(),
            CategoryGroup = categoryGroup.Trim(),
            IsLockedToAdmin = isLockedToAdmin,
            IsLockedToAdminOrManager = isLockedToAdminOrManager
        };
    }
}

[SuppressMessage(
    "Naming",
    "CA1711:Identifiers should not have incorrect suffix",
    Justification = "Matches SQL table [identity].[RolePermissions] domain entity name.")]
public sealed class RolePermission
{
    private RolePermission()
    {
    }

    public Guid RoleId { get; private set; }
    public Guid PermissionId { get; private set; }
    public bool IsGranted { get; private set; }

    public static RolePermission Create(Guid roleId, Guid permissionId, bool isGranted)
    {
        Guard.AgainstDefaultGuid(roleId);
        Guard.AgainstDefaultGuid(permissionId);

        return new RolePermission
        {
            RoleId = roleId,
            PermissionId = permissionId,
            IsGranted = isGranted
        };
    }

    public void SetGranted(bool isGranted) => IsGranted = isGranted;
}