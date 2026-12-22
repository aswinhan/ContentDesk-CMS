namespace Modules.IdentityAccess.Infrastructure.Security;

internal sealed class HybridCacheUserSecurityResolver(
    IdentityAccessDbContext dbContext,
    HybridCache hybridCache) : IUserSecurityContextResolver
{
    public static string UserCacheKey(Guid userId) => $"identity:sec:{userId:N}";
    public static string UserCacheTag(Guid userId) => $"user:{userId:N}:perms";
    public const string RolesCacheTag = "rbac:roles";

    public async Task<UserSecuritySnapshot?> ResolveAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var tags = new[] { UserCacheTag(userId), RolesCacheTag };

        var cached = await hybridCache.GetOrCreateAsync(
            UserCacheKey(userId),
            async ct => await LoadSnapshotFromDatabaseAsync(userId, ct),
            new HybridCacheEntryOptions
            {
                Expiration = TimeSpan.FromMinutes(10),
                LocalCacheExpiration = TimeSpan.FromMinutes(1)
            },
            tags,
            cancellationToken);

        if (cached is null)
        {
            return null;
        }

        return new UserSecuritySnapshot(
            cached.UserId,
            cached.Email,
            cached.FullName,
            cached.Initials,
            cached.RoleCode,
            cached.RoleName,
            cached.IsAdmin,
            cached.MustChangePassword,
            cached.RestrictAuditAccess,
            cached.BlockSoftDeleteOverride,
            cached.Permissions.ToFrozenSet(StringComparer.Ordinal),
            cached.AccessibleProjectIds.ToFrozenSet(),
            cached.AccessibleEnvironmentIds.ToFrozenSet());
    }

    public async Task EvictUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        await hybridCache.RemoveByTagAsync(UserCacheTag(userId), cancellationToken);
        await hybridCache.RemoveAsync(UserCacheKey(userId), cancellationToken);
    }

    public async Task EvictAllRolesAsync(CancellationToken cancellationToken) =>
        await hybridCache.RemoveByTagAsync(RolesCacheTag, cancellationToken);

    internal sealed record CachedUserSecurityRecord(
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
        string[] Permissions,
        Guid[] AccessibleProjectIds,
        Guid[] AccessibleEnvironmentIds);

    private async Task<CachedUserSecurityRecord?> LoadSnapshotFromDatabaseAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var user = await dbContext.UserAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(account => account.Id == userId, cancellationToken);

        if (user is null || user.AccountStatus != AccountStatus.Active)
        {
            return null;
        }

        var role = await dbContext.RoleDefinitions
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == user.RoleId, cancellationToken);

        if (role is null)
        {
            return null;
        }

        var grantedRoleKeys = await (
            from rp in dbContext.RolePermissions.AsNoTracking()
            join pd in dbContext.PermissionDefinitions.AsNoTracking() on rp.PermissionId equals pd.Id
            where rp.RoleId == role.Id && rp.IsGranted
            select pd.PermissionKey)
            .ToListAsync(cancellationToken);

        var overrides = await (
            from uo in dbContext.UserPermissionOverrides.AsNoTracking()
            join pd in dbContext.PermissionDefinitions.AsNoTracking() on uo.PermissionId equals pd.Id
            where uo.UserId == user.Id
            select new { pd.PermissionKey, uo.IsAllowed })
            .ToListAsync(cancellationToken);

        var effectiveMatrixKeys = new HashSet<string>(grantedRoleKeys, StringComparer.Ordinal);
        var restrictAuditAccess = false;
        var blockSoftDeleteOverride = false;

        foreach (var item in overrides)
        {
            if (item.IsAllowed)
            {
                effectiveMatrixKeys.Add(item.PermissionKey);
            }
            else
            {
                effectiveMatrixKeys.Remove(item.PermissionKey);
                if (item.PermissionKey == PermissionKey.MatrixAuditViewTrail)
                {
                    restrictAuditAccess = true;
                }
                else if (item.PermissionKey == PermissionKey.MatrixContentDeleteKeys)
                {
                    blockSoftDeleteOverride = true;
                }
            }
        }

        var expandedPermissions = PermissionCatalog.ExpandPermissions(effectiveMatrixKeys);

        var scopes = await dbContext.UserAccessScopes
            .AsNoTracking()
            .Where(scope => scope.UserId == user.Id)
            .ToListAsync(cancellationToken);

        var projectIds = scopes
            .Select(scope => scope.ProjectId)
            .ToFrozenSet();

        var environmentIds = scopes
            .Where(scope => scope.EnvironmentId.HasValue)
            .Select(scope => scope.EnvironmentId!.Value)
            .ToFrozenSet();

        return new CachedUserSecurityRecord(
            user.Id,
            user.Email,
            user.FullName,
            user.Initials,
            role.RoleCode,
            role.Name,
            string.Equals(role.RoleCode, RoleCode.Admin, StringComparison.Ordinal),
            user.MustChangePassword,
            restrictAuditAccess,
            blockSoftDeleteOverride,
            [.. expandedPermissions],
            [.. projectIds],
            [.. environmentIds]);
    }
}