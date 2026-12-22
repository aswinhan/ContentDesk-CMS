namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed partial class RbacAdminService
{
    public async Task<RbacUsersListDto> GetUsersAsync(CancellationToken cancellationToken = default)
    {
        var roles = await dbContext.RoleDefinitions.AsNoTracking().ToListAsync(cancellationToken);
        var rolesById = roles.ToDictionary(role => role.Id);
        var users = await dbContext.UserAccounts.AsNoTracking().OrderBy(user => user.FullName).ToListAsync(cancellationToken);
        var scopes = await dbContext.UserAccessScopes.AsNoTracking().ToListAsync(cancellationToken);
        var overrides = await (
            from uo in dbContext.UserPermissionOverrides.AsNoTracking()
            join pd in dbContext.PermissionDefinitions.AsNoTracking() on uo.PermissionId equals pd.Id
            select new { uo.UserId, pd.PermissionKey, uo.IsAllowed })
            .ToListAsync(cancellationToken);

        var userDtos = users.Select(user =>
        {
            var role = rolesById[user.RoleId];
            var userOverrides = overrides.Where(item => item.UserId == user.Id).ToArray();
            var restrictAudit = userOverrides.Any(item => item.PermissionKey == PermissionKey.MatrixAuditViewTrail && !item.IsAllowed);
            var blockSoftDelete = userOverrides.Any(item => item.PermissionKey == PermissionKey.MatrixContentDeleteKeys && !item.IsAllowed);

            var userScopes = scopes
                .Where(scope => scope.UserId == user.Id)
                .GroupBy(scope => scope.ProjectId)
                .Select(group => new UserScopeEntryDto(
                    group.Key.ToString("D"),
                    group.Where(item => item.EnvironmentId.HasValue).Select(item => item.EnvironmentId!.Value.ToString("D")).Distinct().ToArray(),
                    group.First().ContainerSelection,
                    group.First().LocaleSelection))
                .ToArray();

            return new RbacUserDto(
                user.Id.ToString("D"), user.FullName, user.Email, user.Initials,
                role.RoleCode, role.Name, user.AccountStatus.ToString(),
                user.IsNewSelfSignup, user.MustChangePassword, restrictAudit, blockSoftDelete, userScopes);
        }).ToArray();

        var roleSummaries = roles
            .OrderBy(role => GetRoleSortOrder(role.RoleCode))
            .Select(role => new RoleSummaryDto(role.RoleCode, role.Name))
            .ToArray();

        return new RbacUsersListDto(userDtos, roleSummaries);
    }

    public async Task<Result<CreateRbacUserResultDto>> CreateUserAsync(
        string fullName,
        string email,
        string roleIdOrCode,
        IReadOnlyList<UserScopeEntryDto> scopes,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();
        var domain = AllowedEmailDomain.ExtractDomainFromEmail(normalizedEmail);
        var isAllowed = domain is not null && await dbContext.AllowedEmailDomains
            .AsNoTracking()
            .AnyAsync(item => item.Domain == domain && item.IsActive, cancellationToken);

        if (!isAllowed)
        {
            return Result.Failure<CreateRbacUserResultDto>(
                Error.Validation("Identity.InvalidDomain", "Only active corporate email domains are permitted."));
        }

        if (await dbContext.UserAccounts.AsNoTracking().AnyAsync(user => user.Email == normalizedEmail, cancellationToken))
        {
            return Result.Failure<CreateRbacUserResultDto>(
                Error.Conflict("Identity.DuplicateEmail", $"{normalizedEmail} already exists."));
        }

        var role = await ResolveRoleAsync(roleIdOrCode, cancellationToken)
            ?? await ResolveRoleAsync(RoleCode.Viewer, cancellationToken);
        if (role is null)
        {
            return Result.Failure<CreateRbacUserResultDto>(Error.Failure("Rbac.RoleNotFound", "Target role does not exist."));
        }

        var tempPassword = JwtTokenGenerator.GenerateTemporaryPassword();
        var utcNow = timeProvider.GetUtcNow();
        var user = UserAccount.Create(
            Guid.NewGuid(), normalizedEmail, fullName, "pending", role.Id,
            mustChangePassword: true, isNewSelfSignup: scopes.Count == 0, AccountStatus.Active, utcNow);
        user.IssueTemporaryPassword(passwordHasher.HashPassword(user, tempPassword));

        dbContext.UserAccounts.Add(user);
        AddScopeEntities(user.Id, scopes);
        await dbContext.SaveChangesAsync(cancellationToken);

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.System, null, "Platform", null, "Platform", null,
                "RBAC_USER_CREATED", user.Email, "none", $"{role.Name} ({scopes.Count} projects)",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        var users = await GetUsersAsync(cancellationToken);
        var createdDto = users.Users.First(item => item.Id == user.Id.ToString("D"));
        return Result.Success(new CreateRbacUserResultDto(createdDto, tempPassword, audit.CurrentHash));
    }
}