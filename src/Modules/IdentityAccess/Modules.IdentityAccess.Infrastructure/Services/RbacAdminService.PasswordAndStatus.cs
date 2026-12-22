namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class RbacAdminService
{
    public async Task<Result<TempPasswordResultDto>> ResetPasswordAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var user = await dbContext.UserAccounts.FirstOrDefaultAsync(account => account.Id == userId, cancellationToken);
        if (user is null)
        {
            return Result.Failure<TempPasswordResultDto>(Error.NotFound("Identity.UserNotFound", "User account not found."));
        }

        var utcNow = timeProvider.GetUtcNow();
        var tempPassword = JwtTokenGenerator.GenerateTemporaryPassword();
        user.IssueTemporaryPassword(passwordHasher.HashPassword(user, tempPassword));

        await dbContext.RefreshTokens
            .Where(token => token.UserId == user.Id && token.RevokedAtUtc == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(token => token.RevokedAtUtc, utcNow), cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        await securityResolver.EvictUserAsync(user.Id, cancellationToken);

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.System, null, "Platform", null, "Platform", null,
                "ADMIN_TEMP_PASSWORD_ISSUED", user.Email, "active_session", "sessions_revoked_force_reset",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(new TempPasswordResultDto(tempPassword, audit.CurrentHash));
    }

    public async Task<Result<UpdateUserScopeResultDto>> UpdateUserStatusAsync(
        Guid userId,
        string status,
        CancellationToken cancellationToken = default)
    {
        if (!Enum.TryParse<AccountStatus>(status, true, out var nextStatus))
        {
            return Result.Failure<UpdateUserScopeResultDto>(Error.Validation("Identity.InvalidStatus", "Invalid account status."));
        }

        var user = await dbContext.UserAccounts.FirstOrDefaultAsync(account => account.Id == userId, cancellationToken);
        if (user is null)
        {
            return Result.Failure<UpdateUserScopeResultDto>(Error.NotFound("Identity.UserNotFound", "User account not found."));
        }

        var previous = user.AccountStatus.ToString();
        var utcNow = timeProvider.GetUtcNow();
        user.SetStatus(nextStatus);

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
                "RBAC_USER_STATUS_UPDATED", user.Email, previous, nextStatus.ToString(),
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        var list = await GetUsersAsync(cancellationToken);
        return Result.Success(new UpdateUserScopeResultDto(list.Users.First(item => item.Id == user.Id.ToString("D")), audit.CurrentHash));
    }
}