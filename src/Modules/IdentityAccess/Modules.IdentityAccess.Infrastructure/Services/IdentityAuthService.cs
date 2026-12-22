namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class IdentityAuthService(
    IdentityAccessDbContext dbContext,
    IPasswordHasher<UserAccount> passwordHasher,
    JwtTokenGenerator tokenGenerator,
    HybridCacheUserSecurityResolver securityResolver,
    IActivityAuditPublicApi auditApi,
    ICurrentUserContext currentUserContext,
    IOptions<JwtOptions> jwtOptions,
    TimeProvider timeProvider) : IIdentityAuthService
{
    public async Task<Result<AuthSessionOutcome>> SignInAsync(
        string email,
        string password,
        bool rememberMe,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();
        var domain = AllowedEmailDomain.ExtractDomainFromEmail(normalizedEmail);
        var isAllowedDomain = domain is not null && await dbContext.AllowedEmailDomains
            .AsNoTracking()
            .AnyAsync(item => item.Domain == domain && item.IsActive, cancellationToken);

        if (!isAllowedDomain)
        {
            return Result.Failure<AuthSessionOutcome>(
                Error.Validation("Auth.InvalidDomain", "Only active corporate email domains are permitted."));
        }

        var user = await dbContext.UserAccounts
            .FirstOrDefaultAsync(account => account.Email == normalizedEmail, cancellationToken);

        if (user is null)
        {
            return Result.Failure<AuthSessionOutcome>(
                Error.Unauthorized("Auth.InvalidCredentials", "Invalid corporate email or workspace password."));
        }

        var utcNow = timeProvider.GetUtcNow();
        if (user.AccountStatus == AccountStatus.Deactivated)
        {
            return Result.Failure<AuthSessionOutcome>(
                Error.Forbidden("Auth.AccountDeactivated", "This account has been deactivated by an Administrator."));
        }

        if (user.IsLockedOutAt(utcNow))
        {
            return Result.Failure<AuthSessionOutcome>(
                Error.Unauthorized("Auth.AccountLocked", "Account is temporarily locked due to failed attempts or Admin lock."));
        }

        var verification = passwordHasher.VerifyHashedPassword(user, user.PasswordHash, password);
        if (verification == PasswordVerificationResult.Failed)
        {
            user.RecordFailedLogin(utcNow);
            await dbContext.SaveChangesAsync(cancellationToken);

            await auditApi.AppendAsync(
                new AuditEntryRequest(
                    user.Id, user.Email, user.FullName, AuditActorType.Human,
                    null, "Platform", null, "Platform", null,
                    "AUTH_LOGIN_FAILED", user.Email, "active", $"failed_count={user.FailedLoginCount}",
                    currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
                cancellationToken);

            return Result.Failure<AuthSessionOutcome>(
                Error.Unauthorized("Auth.InvalidCredentials", "Invalid corporate email or workspace password."));
        }

        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.CompletePasswordChange(passwordHasher.HashPassword(user, password));
        }

        user.RecordSuccessfulLogin(utcNow);

        var refreshDays = rememberMe ? Math.Max(1, jwtOptions.Value.RefreshTokenDays) : 1;
        var expiresAtUtc = utcNow.AddDays(refreshDays);
        var (rawRefresh, tokenHash) = JwtTokenGenerator.GenerateRefreshToken();
        dbContext.RefreshTokens.Add(RefreshToken.Create(
            Guid.NewGuid(), tokenHash, user.Id, Guid.NewGuid(), expiresAtUtc, utcNow));
        await dbContext.SaveChangesAsync(cancellationToken);

        await securityResolver.EvictUserAsync(user.Id, cancellationToken);
        var snapshot = await securityResolver.ResolveAsync(user.Id, cancellationToken);
        if (snapshot is null)
        {
            return Result.Failure<AuthSessionOutcome>(
                Error.Unauthorized("Auth.Unauthorized", "Unable to resolve active user permissions."));
        }

        var accessToken = tokenGenerator.GenerateAccessToken(snapshot);
        await auditApi.AppendAsync(
            new AuditEntryRequest(
                user.Id, user.Email, user.FullName, AuditActorType.Human,
                null, "Platform", null, "Platform", null,
                "AUTH_LOGIN_SUCCESS", user.Email, "—", "session_issued",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(new AuthSessionOutcome(
            new AuthResponseDto(accessToken, MapAuthUser(snapshot, user)),
            rawRefresh,
            expiresAtUtc));
    }
}