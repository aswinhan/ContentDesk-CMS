namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class RbacAdminService
{
    private void AddScopeEntities(Guid userId, IReadOnlyList<UserScopeEntryDto> scopes)
    {
        foreach (var scope in scopes)
        {
            if (!Guid.TryParse(scope.ProjectId, out var projectGuid))
            {
                continue;
            }

            if (scope.EnvironmentIds.Count == 0)
            {
                dbContext.UserAccessScopes.Add(UserAccessScope.Create(
                    Guid.NewGuid(), userId, projectGuid, null, null, null, scope.ContainerSelection, scope.LocaleSelection));
                continue;
            }

            foreach (var rawEnvId in scope.EnvironmentIds.Distinct(StringComparer.OrdinalIgnoreCase))
            {
                if (Guid.TryParse(rawEnvId, out var envGuid))
                {
                    dbContext.UserAccessScopes.Add(UserAccessScope.Create(
                        Guid.NewGuid(), userId, projectGuid, envGuid, null, null, scope.ContainerSelection, scope.LocaleSelection));
                }
            }
        }
    }

    private async Task ApplyOverrideAsync(
        Guid userId,
        string permissionKey,
        bool? blockFlag,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken)
    {
        if (!blockFlag.HasValue)
        {
            return;
        }

        var permission = await dbContext.PermissionDefinitions
            .AsNoTracking()
            .FirstOrDefaultAsync(pd => pd.PermissionKey == permissionKey, cancellationToken);
        if (permission is null)
        {
            return;
        }

        var existing = await dbContext.UserPermissionOverrides
            .FirstOrDefaultAsync(uo => uo.UserId == userId && uo.PermissionId == permission.Id, cancellationToken);

        if (blockFlag.Value)
        {
            var actorId = currentUserContext.UserId ?? userId;
            if (existing is null)
            {
                dbContext.UserPermissionOverrides.Add(UserPermissionOverride.Create(userId, permission.Id, false, actorId, utcNow));
            }
            else
            {
                existing.Update(false, actorId, utcNow);
            }
        }
        else if (existing is not null)
        {
            dbContext.UserPermissionOverrides.Remove(existing);
        }
    }
}