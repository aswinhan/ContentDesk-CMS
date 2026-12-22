namespace Modules.Common.Application.Abstractions.Security;

public sealed record UserSecuritySnapshot(
    Guid UserId,
    string Email,
    string FullName,
    string Initials,
    string RoleCode,
    string RoleName,
    bool IsAdmin,
    bool MustChangePassword,
    bool RestrictAuditAccess,
    bool BlockSoftDeleteOverride,
    IReadOnlySet<string> Permissions,
    IReadOnlySet<Guid> AccessibleProjectIds,
    IReadOnlySet<Guid> AccessibleEnvironmentIds);

public interface IUserSecurityContextResolver
{
    Task<UserSecuritySnapshot?> ResolveAsync(Guid userId, CancellationToken cancellationToken);
}

public interface ICurrentUserContext
{
    Guid? UserId { get; }
    string? Email { get; }
    string? RoleCode { get; }
    bool IsAuthenticated { get; }
    bool IsAdmin { get; }
    string? CorrelationId { get; }
    IReadOnlySet<string> Permissions { get; }
    IReadOnlySet<Guid> AccessibleProjectIds { get; }
    IReadOnlySet<Guid> AccessibleEnvironmentIds { get; }

    bool HasPermission(string permissionKey);
    bool HasScopeAccess(Guid? projectId, Guid? environmentId);
}
