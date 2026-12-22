namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class IdentityAuthService
{
    public async Task<Result<RefreshSessionOutcome>> RefreshAsync(
        string rawRefreshToken,
        string? originHeader,
        string? expectedOrigin,
        CancellationToken cancellationToken = default)
    {
        if (!IsOriginValid(originHeader, expectedOrigin))
        {
            return Result.Failure<RefreshSessionOutcome>(
                Error.Forbidden("Auth.InvalidOrigin", "Refresh origin header failed CSRF verification."));
        }

        var utcNow = timeProvider.GetUtcNow();
        var tokenHash = JwtTokenGenerator.HashRefreshToken(rawRefreshToken);

        var presentedToken = await dbContext.RefreshTokens
            .FirstOrDefaultAsync(token => token.TokenHash == tokenHash, cancellationToken);

        if (presentedToken is null)
        {
            return Result.Failure<RefreshSessionOutcome>(
                Error.Unauthorized("Auth.InvalidRefreshToken", "Refresh session token is invalid."));
        }

        if (presentedToken.IsRevoked)
        {
            await dbContext.RefreshTokens
                .Where(token => token.FamilyId == presentedToken.FamilyId && token.RevokedAtUtc == null)
                .ExecuteUpdateAsync(
                    setters => setters.SetProperty(token => token.RevokedAtUtc, utcNow),
                    cancellationToken);

            await securityResolver.EvictUserAsync(presentedToken.UserId, cancellationToken);

            var compromisedUser = await dbContext.UserAccounts
                .AsNoTracking()
                .FirstOrDefaultAsync(account => account.Id == presentedToken.UserId, cancellationToken);

            await auditApi.AppendAsync(
                new AuditEntryRequest(
                    presentedToken.UserId,
                    compromisedUser?.Email ?? "unknown@in.abb.com",
                    compromisedUser?.FullName ?? "Unknown",
                    AuditActorType.System,
                    null, "Platform", null, "Platform", null,
                    "SECURITY_REFRESH_TOKEN_REUSE_DETECTED",
                    $"family:{presentedToken.FamilyId:N}",
                    "revoked_token_replayed",
                    "entire_family_revoked",
                    currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                    "Automatic refresh token family revocation on replay detection"),
                cancellationToken);

            return Result.Failure<RefreshSessionOutcome>(
                Error.Unauthorized("Auth.RefreshTokenReuse", "Refresh token replay detected; session family revoked."));
        }

        if (presentedToken.ExpiresAtUtc <= utcNow)
        {
            return Result.Failure<RefreshSessionOutcome>(
                Error.Unauthorized("Auth.RefreshTokenExpired", "Refresh session has expired."));
        }

        var snapshot = await securityResolver.ResolveAsync(presentedToken.UserId, cancellationToken);
        if (snapshot is null)
        {
            return Result.Failure<RefreshSessionOutcome>(
                Error.Unauthorized("Auth.AccountUnavailable", "User account is locked or deactivated."));
        }

        var expiresAtUtc = utcNow.AddDays(Math.Max(1, jwtOptions.Value.RefreshTokenDays));
        var (nextRawToken, nextTokenHash) = JwtTokenGenerator.GenerateRefreshToken();
        var nextToken = RefreshToken.Create(
            Guid.NewGuid(), nextTokenHash, presentedToken.UserId, presentedToken.FamilyId, expiresAtUtc, utcNow);

        presentedToken.Revoke(utcNow, nextToken.Id);
        dbContext.RefreshTokens.Add(nextToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        var accessToken = tokenGenerator.GenerateAccessToken(snapshot);
        return Result.Success(new RefreshSessionOutcome(
            new RefreshTokenResponseDto(accessToken),
            nextRawToken,
            expiresAtUtc));
    }
}