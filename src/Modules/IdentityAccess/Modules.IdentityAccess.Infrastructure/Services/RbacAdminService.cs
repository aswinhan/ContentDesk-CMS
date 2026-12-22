namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class RbacAdminService(
    IdentityAccessDbContext dbContext,
    IPasswordHasher<UserAccount> passwordHasher,
    HybridCacheUserSecurityResolver securityResolver,
    IActivityAuditPublicApi auditApi,
    ICurrentUserContext currentUserContext,
    TimeProvider timeProvider) : IRbacAdminService
{
    public async Task<RbacMatrixDto> GetRoleMatrixAsync(CancellationToken cancellationToken = default)
    {
        var roles = await dbContext.RoleDefinitions.AsNoTracking().ToListAsync(cancellationToken);
        var rolePermissions = await (
            from rp in dbContext.RolePermissions.AsNoTracking()
            join pd in dbContext.PermissionDefinitions.AsNoTracking() on rp.PermissionId equals pd.Id
            where rp.IsGranted
            select new { rp.RoleId, pd.PermissionKey })
            .ToListAsync(cancellationToken);

        var userCounts = await dbContext.UserAccounts
            .AsNoTracking()
            .GroupBy(user => user.RoleId)
            .Select(group => new { RoleId = group.Key, Count = group.Count() })
            .ToDictionaryAsync(item => item.RoleId, item => item.Count, cancellationToken);

        var totalAccounts = await dbContext.UserAccounts.AsNoTracking().CountAsync(cancellationToken);
        var pendingPromotionCount = await dbContext.UserAccounts
            .AsNoTracking()
            .CountAsync(user => user.IsNewSelfSignup, cancellationToken);
        var totalPermissionsCount = await dbContext.PermissionDefinitions.AsNoTracking().CountAsync(cancellationToken);

        var orderedRoles = roles
            .OrderBy(role => GetRoleSortOrder(role.RoleCode))
            .Select(role => new RbacRoleDto(
                role.RoleCode, role.Name, role.Description,
                userCounts.GetValueOrDefault(role.Id, 0), role.Tone,
                rolePermissions.Where(rp => rp.RoleId == role.Id)
                    .Select(rp => rp.PermissionKey)
                    .OrderBy(key => key, StringComparer.Ordinal)
                    .ToArray()))
            .ToArray();

        return new RbacMatrixDto(totalAccounts, pendingPromotionCount, totalPermissionsCount, orderedRoles);
    }

    private async Task<RoleDefinition?> ResolveRoleAsync(string roleIdOrCode, CancellationToken cancellationToken)
    {
        if (Guid.TryParse(roleIdOrCode, out var roleGuid))
        {
            return await dbContext.RoleDefinitions.AsNoTracking().FirstOrDefaultAsync(r => r.Id == roleGuid, cancellationToken);
        }

        return await dbContext.RoleDefinitions.AsNoTracking().FirstOrDefaultAsync(r => r.RoleCode == roleIdOrCode, cancellationToken);
    }

    private static int GetRoleSortOrder(string roleCode) => roleCode switch
    {
        RoleCode.Admin => 0,
        RoleCode.Manager => 1,
        RoleCode.ContentEditor => 2,
        RoleCode.Reviewer => 3,
        RoleCode.Developer => 4,
        RoleCode.Viewer => 5,
        _ => 99
    };
}