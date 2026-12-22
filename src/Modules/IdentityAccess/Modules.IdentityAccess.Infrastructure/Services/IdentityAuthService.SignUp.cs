namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class IdentityAuthService
{
    public async Task<Result<AuthSessionOutcome>> SignUpAsync(
        string fullName,
        string email,
        string password,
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
                Error.Validation("Auth.InvalidDomain", "Only active @in.abb.com corporate accounts are permitted."));
        }

        var exists = await dbContext.UserAccounts
            .AsNoTracking()
            .AnyAsync(account => account.Email == normalizedEmail, cancellationToken);

        if (exists)
        {
            return Result.Failure<AuthSessionOutcome>(
                Error.Conflict("Auth.DuplicateEmail", "An account with this corporate email already exists."));
        }

        var viewerRole = await dbContext.RoleDefinitions
            .AsNoTracking()
            .FirstOrDefaultAsync(role => role.RoleCode == RoleCode.Viewer, cancellationToken);

        if (viewerRole is null)
        {
            return Result.Failure<AuthSessionOutcome>(
                Error.Failure("Auth.RoleNotSeeded", "Default Read-Only Viewer role is not seeded."));
        }

        var utcNow = timeProvider.GetUtcNow();
        var user = UserAccount.Create(
            Guid.NewGuid(),
            normalizedEmail,
            fullName,
            "pending",
            viewerRole.Id,
            mustChangePassword: false,
            isNewSelfSignup: true,
            AccountStatus.Active,
            utcNow);

        user.CompletePasswordChange(passwordHasher.HashPassword(user, password));

        var expiresAtUtc = utcNow.AddDays(Math.Max(1, jwtOptions.Value.RefreshTokenDays));
        var (rawRefresh, tokenHash) = JwtTokenGenerator.GenerateRefreshToken();
        dbContext.UserAccounts.Add(user);
        dbContext.RefreshTokens.Add(RefreshToken.Create(
            Guid.NewGuid(), tokenHash, user.Id, Guid.NewGuid(), expiresAtUtc, utcNow));
        await dbContext.SaveChangesAsync(cancellationToken);

        var snapshot = await securityResolver.ResolveAsync(user.Id, cancellationToken);
        if (snapshot is null)
        {
            return Result.Failure<AuthSessionOutcome>(
                Error.Failure("Auth.SnapshotFailure", "Failed to build security snapshot for new user."));
        }

        var accessToken = tokenGenerator.GenerateAccessToken(snapshot);
        await auditApi.AppendAsync(
            new AuditEntryRequest(
                user.Id, user.Email, user.FullName, AuditActorType.Human,
                null, "Platform", null, "Platform", null,
                "AUTH_SELF_SIGNUP", user.Email, "none", "Read-Only Viewer (0 scopes)",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(new AuthSessionOutcome(
            new AuthResponseDto(accessToken, MapAuthUser(snapshot, user)),
            rawRefresh,
            expiresAtUtc));
    }
}