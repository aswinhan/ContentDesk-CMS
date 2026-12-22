namespace ContentDesk.Host.Initialization;

internal static partial class M5IdentitySeeder
{
    public static async Task SeedAlwaysAsync(
        IdentityAccessDbContext dbContext,
        TimeProvider timeProvider,
        CancellationToken cancellationToken)
    {
        var utcNow = timeProvider.GetUtcNow();

        if (!await dbContext.AllowedEmailDomains.AnyAsync(d => d.Domain == "in.abb.com", cancellationToken))
        {
            dbContext.AllowedEmailDomains.Add(AllowedEmailDomain.Create(
                M5SeedIds.DomainInAbbComId, "in.abb.com", "ABB India Corporate Directory (Primary)", true, true, utcNow));
        }

        var roleSpecs = new (Guid Id, string Code, string Name, string Desc, string Tone)[]
        {
            (M5SeedIds.RoleAdminId, RoleCode.Admin, "Admin", "Full global access, RBAC, AI engine & SQL backups", "red"),
            (M5SeedIds.RoleManagerId, RoleCode.Manager, "Manager", "Project/Env management & Production Publishing", "sky"),
            (M5SeedIds.RoleEditorId, RoleCode.ContentEditor, "Content Editor", "Author StaticText/SVGs, Excel import & AI drafts", "mint"),
            (M5SeedIds.RoleReviewerId, RoleCode.Reviewer, "Localization Reviewer", "LQA review queue, approve locales & Glossary/TM", "primary"),
            (M5SeedIds.RoleDeveloperId, RoleCode.Developer, "Developer", "Containers, Excel import, Delivery API keys & Webhooks", "cream"),
            (M5SeedIds.RoleViewerId, RoleCode.Viewer, "Read-Only Viewer", "Auto-assigned on @in.abb.com self-sign-up (0 projects)", "neutral")
        };

        var existingRoleCodes = await dbContext.RoleDefinitions.Select(r => r.RoleCode).ToHashSetAsync(cancellationToken);
        foreach (var spec in roleSpecs)
        {
            if (!existingRoleCodes.Contains(spec.Code))
            {
                dbContext.RoleDefinitions.Add(RoleDefinition.Create(spec.Id, spec.Code, spec.Name, spec.Desc, spec.Tone));
            }
        }

        var existingPermKeys = await dbContext.PermissionDefinitions.Select(p => p.PermissionKey).ToHashSetAsync(cancellationToken);
        for (var idx = 0; idx < PermissionCatalog.MatrixPermissions.Count; idx++)
        {
            var meta = PermissionCatalog.MatrixPermissions[idx];
            if (!existingPermKeys.Contains(meta.Key))
            {
                dbContext.PermissionDefinitions.Add(PermissionDefinition.Create(
                    M5SeedIds.PermissionIdForIndex(idx),
                    meta.Key, meta.Label, meta.CategoryGroup,
                    meta.LockPolicy == PermissionLockPolicy.AdminOnly,
                    meta.LockPolicy == PermissionLockPolicy.AdminOrManagerOnly));
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        if (!await dbContext.RolePermissions.AnyAsync(cancellationToken))
        {
            var roles = await dbContext.RoleDefinitions.AsNoTracking().ToDictionaryAsync(r => r.RoleCode, r => r.Id, cancellationToken);
            var perms = await dbContext.PermissionDefinitions.AsNoTracking().ToDictionaryAsync(p => p.PermissionKey, p => p.Id, cancellationToken);

            foreach (var (roleCode, grantedKeys) in BuildDefaultRoleGrants())
            {
                var roleId = roles[roleCode];
                var grantedSet = grantedKeys.ToHashSet(StringComparer.Ordinal);
                foreach (var (permKey, permId) in perms)
                {
                    dbContext.RolePermissions.Add(RolePermission.Create(roleId, permId, grantedSet.Contains(permKey)));
                }
            }

            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}