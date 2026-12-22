namespace Modules.Common.API.Security;

internal sealed class HttpCurrentUserContext(IHttpContextAccessor httpContextAccessor) : ICurrentUserContext
{
    private static readonly IReadOnlySet<string> EmptyPermissions = FrozenSet<string>.Empty;
    private static readonly IReadOnlySet<Guid> EmptyGuids = FrozenSet<Guid>.Empty;

    private UserSecuritySnapshot? Snapshot =>
        httpContextAccessor.HttpContext?.Items[Middleware.UserSecurityContextMiddleware.SnapshotItemKey] as UserSecuritySnapshot;

    private bool IsBlocked =>
        httpContextAccessor.HttpContext?.Items[Middleware.UserSecurityContextMiddleware.SnapshotBlockedKey] is true;

    public Guid? UserId
    {
        get
        {
            if (Snapshot is not null)
            {
                return Snapshot.UserId;
            }

            var rawId = httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? httpContextAccessor.HttpContext?.User.FindFirstValue("sub");
            return Guid.TryParse(rawId, out var parsed) ? parsed : null;
        }
    }

    public string? Email =>
        Snapshot?.Email ?? httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.Email);

    public string? RoleCode =>
        Snapshot?.RoleCode ?? httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.Role);

    public bool IsAuthenticated =>
        !IsBlocked && (httpContextAccessor.HttpContext?.User.Identity?.IsAuthenticated ?? false);

    public bool IsAdmin =>
        IsAuthenticated && (Snapshot?.IsAdmin ?? string.Equals(RoleCode, Modules.Common.Domain.Security.RoleCode.Admin, StringComparison.Ordinal));

    public string? CorrelationId =>
        httpContextAccessor.HttpContext?.Items["CorrelationId"] as string
        ?? httpContextAccessor.HttpContext?.TraceIdentifier;

    public IReadOnlySet<string> Permissions
    {
        get
        {
            if (!IsAuthenticated)
            {
                return EmptyPermissions;
            }

            if (Snapshot is not null)
            {
                return Snapshot.Permissions;
            }

            var user = httpContextAccessor.HttpContext?.User;
            if (user is null)
            {
                return EmptyPermissions;
            }

            var claimPermissions = user.Claims
                .Where(claim => string.Equals(claim.Type, "permission", StringComparison.Ordinal))
                .Select(claim => claim.Value)
                .ToArray();

            return claimPermissions.Length == 0
                ? EmptyPermissions
                : PermissionCatalog.ExpandPermissions(claimPermissions);
        }
    }

    public IReadOnlySet<Guid> AccessibleProjectIds =>
        IsAuthenticated && Snapshot is not null ? Snapshot.AccessibleProjectIds : EmptyGuids;

    public IReadOnlySet<Guid> AccessibleEnvironmentIds =>
        IsAuthenticated && Snapshot is not null ? Snapshot.AccessibleEnvironmentIds : EmptyGuids;

    public bool HasPermission(string permissionKey)
    {
        if (!IsAuthenticated)
        {
            return false;
        }

        return Permissions.Contains(permissionKey);
    }

    public bool HasScopeAccess(Guid? projectId, Guid? environmentId)
    {
        if (!IsAuthenticated)
        {
            return false;
        }

        if (IsAdmin)
        {
            return true;
        }

        if (Snapshot is null)
        {
            return true;
        }

        if (projectId.HasValue && !Snapshot.AccessibleProjectIds.Contains(projectId.Value))
        {
            return false;
        }

        if (environmentId.HasValue && !Snapshot.AccessibleEnvironmentIds.Contains(environmentId.Value))
        {
            return false;
        }

        return true;
    }
}
