namespace ContentDesk.Host.Initialization;

internal static partial class M5IdentitySeeder
{
    public static async Task SeedDevelopmentUsersAsync(
        IdentityAccessDbContext dbContext,
        IPasswordHasher<UserAccount> passwordHasher,
        TimeProvider timeProvider,
        string defaultPassword,
        CancellationToken cancellationToken)
    {
        if (await dbContext.UserAccounts.AnyAsync(cancellationToken))
        {
            return;
        }

        var utcNow = timeProvider.GetUtcNow();
        var roles = await dbContext.RoleDefinitions.AsNoTracking().ToDictionaryAsync(r => r.RoleCode, r => r.Id, cancellationToken);

        var users = new (Guid Id, string Email, string Name, string RoleCode, bool MustChange, bool IsSelfSignup)[]
        {
            (M5SeedIds.UserAswinId, "aswin.rajan@in.abb.com", "Aswin Rajan", RoleCode.Admin, false, false),
            (M5SeedIds.UserFyodorId, "fyodor.dostoevsky@in.abb.com", "Fyodor Dostoevsky", RoleCode.Reviewer, false, false),
            (M5SeedIds.UserJohnId, "john.doe@in.abb.com", "John Doe", RoleCode.Developer, false, false),
            (M5SeedIds.UserWilliamId, "william.shakespeare@in.abb.com", "William Shakespeare", RoleCode.ContentEditor, true, false),
            (M5SeedIds.UserLinusId, "linus.torvalds@in.abb.com", "Linus Torvalds", RoleCode.Viewer, false, true)
        };

        foreach (var item in users)
        {
            var user = UserAccount.Create(
                item.Id, item.Email, item.Name, "pending", roles[item.RoleCode],
                item.MustChange, item.IsSelfSignup, AccountStatus.Active, utcNow);
            if (item.MustChange)
            {
                user.IssueTemporaryPassword(passwordHasher.HashPassword(user, defaultPassword));
            }
            else
            {
                user.CompletePasswordChange(passwordHasher.HashPassword(user, defaultPassword));
            }

            dbContext.UserAccounts.Add(user);
        }

        var scopes = new[]
        {
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaDevId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaProdV1Id),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaProdV2Id),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectDevId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectStageId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectProdV3Id),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectProdV4Id),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectServoId, M5SeedIds.EnvServoDevId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectServoId, M5SeedIds.EnvServoStageId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserAswinId, M5SeedIds.ProjectServoId, M5SeedIds.EnvServoProdV1Id),

            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserFyodorId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaDevId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserFyodorId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserFyodorId, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectStageId),

            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserJohnId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaDevId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserJohnId, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectDevId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserJohnId, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectStageId),

            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserWilliamId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaDevId),
            UserAccessScope.Create(Guid.NewGuid(), M5SeedIds.UserWilliamId, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId)
        };

        dbContext.UserAccessScopes.AddRange(scopes);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}