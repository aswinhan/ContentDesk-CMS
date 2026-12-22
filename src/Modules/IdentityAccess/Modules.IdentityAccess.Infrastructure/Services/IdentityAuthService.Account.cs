namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class IdentityAuthService
{
    public async Task LogoutAsync(
        string? rawRefreshToken,
        CancellationToken cancellationToken = default)
    {
        var utcNow = timeProvider.GetUtcNow();
        Guid? targetUserId = currentUserContext.UserId;

        if (!string.IsNullOrWhiteSpace(rawRefreshToken))
        {
            var tokenHash = JwtTokenGenerator.HashRefreshToken(rawRefreshToken);
            var token = await dbContext.RefreshTokens
                .AsNoTracking()
                .FirstOrDefaultAsync(row => row.TokenHash == tokenHash, cancellationToken);

            if (token is not null)
            {
                targetUserId ??= token.UserId;
                await dbContext.RefreshTokens
                    .Where(row => row.FamilyId == token.FamilyId && row.RevokedAtUtc == null)
                    .ExecuteUpdateAsync(
                        setters => setters.SetProperty(row => row.RevokedAtUtc, utcNow),
                        cancellationToken);
            }
        }

        if (targetUserId.HasValue)
        {
            await securityResolver.EvictUserAsync(targetUserId.Value, cancellationToken);
        }
    }

    public async Task<Result<AuthUserDto>> GetMeAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var snapshot = await securityResolver.ResolveAsync(userId, cancellationToken);
        var user = await dbContext.UserAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(account => account.Id == userId, cancellationToken);

        if (snapshot is null || user is null)
        {
            return Result.Failure<AuthUserDto>(
                Error.Unauthorized("Auth.Unauthorized", "Active user session not found."));
        }

        return Result.Success(MapAuthUser(snapshot, user));
    }

    private bool IsOriginValid(string? originHeader, string? expectedOrigin)
    {
        if (string.IsNullOrWhiteSpace(originHeader))
        {
            return true;
        }

        var normalized = originHeader.Trim().TrimEnd('/');
        if (!string.IsNullOrWhiteSpace(expectedOrigin) &&
            string.Equals(normalized, expectedOrigin.Trim().TrimEnd('/'), StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        return jwtOptions.Value.AllowedOrigins.Any(allowed =>
            string.Equals(normalized, allowed.Trim().TrimEnd('/'), StringComparison.OrdinalIgnoreCase));
    }

    private AuthUserDto MapAuthUser(UserSecuritySnapshot snapshot, UserAccount user)
    {
        var scopes = dbContext.UserAccessScopes
            .AsNoTracking()
            .Where(scope => scope.UserId == user.Id)
            .ToList()
            .GroupBy(scope => scope.ProjectId)
            .Select(group => new UserScopeDto(
                group.Key.ToString("D"),
                group.Where(item => item.EnvironmentId.HasValue)
                    .Select(item => item.EnvironmentId!.Value.ToString("D"))
                    .Distinct()
                    .ToArray()))
            .ToArray();

        return new AuthUserDto(
            user.Id.ToString("D"), user.Email, user.FullName, user.Initials,
            snapshot.RoleCode, snapshot.RoleName, user.MustChangePassword,
            snapshot.Permissions.OrderBy(key => key, StringComparer.Ordinal).ToArray(),
            scopes);
    }
}