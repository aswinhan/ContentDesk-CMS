namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class RbacAdminService
{
    public async Task<Result<UpdateUserScopeResultDto>> UpdateUserScopeAsync(
        Guid userId,
        string? roleIdOrCode,
        string? status,
        bool? restrictAuditAccess,
        bool? blockSoftDeleteOverride,
        IReadOnlyList<UserScopeEntryDto>? scopes,
        CancellationToken cancellationToken = default)
    {
        var user = await dbContext.UserAccounts.FirstOrDefaultAsync(account => account.Id == userId, cancellationToken);
        if (user is null)
        {
            return Result.Failure<UpdateUserScopeResultDto>(Error.NotFound("Identity.UserNotFound", "User account not found."));
        }

        var targetRole = !string.IsNullOrWhiteSpace(roleIdOrCode)
            ? await ResolveRoleAsync(roleIdOrCode, cancellationToken)
            : await dbContext.RoleDefinitions.AsNoTracking().FirstOrDefaultAsync(r => r.Id == user.RoleId, cancellationToken);

        if (targetRole is null)
        {
            return Result.Failure<UpdateUserScopeResultDto>(Error.NotFound("Rbac.RoleNotFound", $"Role '{roleIdOrCode}' was not found."));
        }

        var nextStatus = !string.IsNullOrWhiteSpace(status) && Enum.TryParse<AccountStatus>(status, true, out var parsed)
            ? parsed
            : user.AccountStatus;

        var utcNow = timeProvider.GetUtcNow();
        user.UpdateGovernance(targetRole.Id, nextStatus, clearNewSignupFlag: scopes is { Count: > 0 });

        if (scopes is not null)
        {
            var oldScopes = await dbContext.UserAccessScopes.Where(s => s.UserId == user.Id).ToListAsync(cancellationToken);
            dbContext.UserAccessScopes.RemoveRange(oldScopes);
            AddScopeEntities(user.Id, scopes);
        }

        await ApplyOverrideAsync(user.Id, PermissionKey.MatrixAuditViewTrail, restrictAuditAccess, utcNow, cancellationToken);
        await ApplyOverrideAsync(user.Id, PermissionKey.MatrixContentDeleteKeys, blockSoftDeleteOverride, utcNow, cancellationToken);

        if (nextStatus != AccountStatus.Active)
        {
            await dbContext.RefreshTokens
                .Where(token => token.UserId == user.Id && token.RevokedAtUtc == null)
                .ExecuteUpdateAsync(setters => setters.SetProperty(token => token.RevokedAtUtc, utcNow), cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await securityResolver.EvictUserAsync(user.Id, cancellationToken);

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.System, null, "Platform", null, "Platform", null,
                "RBAC_USER_SCOPE_UPDATED", user.Email, "previous_scope", $"{targetRole.Name} ({nextStatus})",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        var list = await GetUsersAsync(cancellationToken);
        return Result.Success(new UpdateUserScopeResultDto(list.Users.First(item => item.Id == user.Id.ToString("D")), audit.CurrentHash));
    }
}