namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class RbacAdminService
{
    public async Task<Result<ToggleRolePermissionResultDto>> ToggleRolePermissionAsync(
        string roleIdOrCode,
        string permissionKey,
        bool enabled,
        CancellationToken cancellationToken = default)
    {
        var role = await ResolveRoleAsync(roleIdOrCode, cancellationToken);
        if (role is null)
        {
            return Result.Failure<ToggleRolePermissionResultDto>(Error.NotFound("Rbac.RoleNotFound", $"Role '{roleIdOrCode}' was not found."));
        }

        var permission = await dbContext.PermissionDefinitions
            .AsNoTracking()
            .FirstOrDefaultAsync(pd => pd.PermissionKey == permissionKey, cancellationToken);
        if (permission is null)
        {
            return Result.Failure<ToggleRolePermissionResultDto>(Error.NotFound("Rbac.PermissionNotFound", $"Permission '{permissionKey}' was not found."));
        }

        if (string.Equals(role.RoleCode, RoleCode.Admin, StringComparison.Ordinal) && !enabled)
        {
            return Result.Failure<ToggleRolePermissionResultDto>(Error.Validation("Rbac.AdminImmutable", "Admin role retains full platform permissions."));
        }

        if (permission.IsLockedToAdmin && !string.Equals(role.RoleCode, RoleCode.Admin, StringComparison.Ordinal))
        {
            return Result.Failure<ToggleRolePermissionResultDto>(Error.Forbidden("Rbac.LockedToAdmin", "This governance permission is strictly locked to the Admin role."));
        }

        if (permission.IsLockedToAdminOrManager &&
            !string.Equals(role.RoleCode, RoleCode.Admin, StringComparison.Ordinal) &&
            !string.Equals(role.RoleCode, RoleCode.Manager, StringComparison.Ordinal))
        {
            return Result.Failure<ToggleRolePermissionResultDto>(Error.Forbidden("Rbac.LockedToAdminOrManager", "Production alias switching and rollbacks require Admin or Manager."));
        }

        var existing = await dbContext.RolePermissions
            .FirstOrDefaultAsync(rp => rp.RoleId == role.Id && rp.PermissionId == permission.Id, cancellationToken);

        var wasGranted = existing?.IsGranted ?? false;
        if (existing is null)
        {
            dbContext.RolePermissions.Add(RolePermission.Create(role.Id, permission.Id, enabled));
        }
        else
        {
            existing.SetGranted(enabled);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await securityResolver.EvictAllRolesAsync(cancellationToken);

        var auditResult = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.System, null, "Platform", null, "Platform", null,
                "RBAC_PERMISSION_UPDATED", $"{role.Name}:{permission.PermissionKey}",
                wasGranted ? "granted" : "revoked", enabled ? "granted" : "revoked",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        var matrix = await GetRoleMatrixAsync(cancellationToken);
        return Result.Success(new ToggleRolePermissionResultDto(matrix.Roles.First(item => item.Id == role.RoleCode), auditResult.CurrentHash));
    }
}