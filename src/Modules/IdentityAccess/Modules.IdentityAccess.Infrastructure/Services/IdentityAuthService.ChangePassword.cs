namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class IdentityAuthService
{
    public async Task<Result<AuthSessionOutcome>> ChangePasswordAsync(
        Guid userId,
        string currentPassword,
        string newPassword,
        CancellationToken cancellationToken = default)
    {
        var user = await dbContext.UserAccounts.FirstOrDefaultAsync(account => account.Id == userId, cancellationToken);
        if (user is null)
        {
            return Result.Failure<AuthSessionOutcome>(Error.Unauthorized("Auth.Unauthorized", "User account not found."));
        }

        if (passwordHasher.VerifyHashedPassword(user, user.PasswordHash, currentPassword) == PasswordVerificationResult.Failed)
        {
            return Result.Failure<AuthSessionOutcome>(Error.Unauthorized("Auth.InvalidCurrentPassword", "The current password is incorrect."));
        }

        var utcNow = timeProvider.GetUtcNow();
        user.CompletePasswordChange(passwordHasher.HashPassword(user, newPassword));

        await dbContext.RefreshTokens
            .Where(token => token.UserId == user.Id && token.RevokedAtUtc == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(token => token.RevokedAtUtc, utcNow), cancellationToken);

        var expiresAtUtc = utcNow.AddDays(Math.Max(1, jwtOptions.Value.RefreshTokenDays));
        var (rawRefresh, tokenHash) = JwtTokenGenerator.GenerateRefreshToken();
        dbContext.RefreshTokens.Add(RefreshToken.Create(Guid.NewGuid(), tokenHash, user.Id, Guid.NewGuid(), expiresAtUtc, utcNow));
        await dbContext.SaveChangesAsync(cancellationToken);

        await securityResolver.EvictUserAsync(user.Id, cancellationToken);
        var snapshot = await securityResolver.ResolveAsync(user.Id, cancellationToken);
        if (snapshot is null)
        {
            return Result.Failure<AuthSessionOutcome>(Error.Failure("Auth.SnapshotFailure", "Unable to resolve user snapshot."));
        }

        var accessToken = tokenGenerator.GenerateAccessToken(snapshot);
        await auditApi.AppendAsync(
            new AuditEntryRequest(
                user.Id, user.Email, user.FullName, AuditActorType.Human,
                null, "Platform", null, "Platform", null,
                "AUTH_PASSWORD_CHANGED", user.Email, "mustChangePassword=true", "password_rotated",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(new AuthSessionOutcome(
            new AuthResponseDto(accessToken, MapAuthUser(snapshot, user)),
            rawRefresh,
            expiresAtUtc));
    }
}