namespace Modules.IdentityAccess.Infrastructure.Persistence.Configurations;

internal sealed class UserAccountConfiguration : IEntityTypeConfiguration<UserAccount>
{
    public void Configure(EntityTypeBuilder<UserAccount> builder)
    {
        builder.ToTable("UserAccounts", IdentityAccessDbContext.Schema);
        builder.HasKey(user => user.Id);

        builder.Property(user => user.Email)
            .HasMaxLength(256)
            .UseCollation("SQL_Latin1_General_CP1_CI_AS")
            .IsRequired();

        builder.HasIndex(user => user.Email).IsUnique();

        builder.Property(user => user.FullName).HasMaxLength(160).IsRequired();
        builder.Property(user => user.Initials).HasMaxLength(8).IsRequired();
        builder.Property(user => user.PasswordHash).HasMaxLength(512).IsRequired();
        builder.Property(user => user.RoleId).IsRequired();
        builder.Property(user => user.MustChangePassword).IsRequired();
        builder.Property(user => user.IsNewSelfSignup).IsRequired();

        builder.Property(user => user.AccountStatus)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(user => user.FailedLoginCount).IsRequired();
        builder.Property(user => user.CreatedAtUtc).IsRequired();

        builder.HasOne<RoleDefinition>()
            .WithMany()
            .HasForeignKey(user => user.RoleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("RefreshTokens", IdentityAccessDbContext.Schema);
        builder.HasKey(token => token.Id);

        builder.Property(token => token.TokenHash)
            .HasColumnType("binary(32)")
            .HasMaxLength(32)
            .IsFixedLength()
            .IsRequired();

        builder.HasIndex(token => token.TokenHash).IsUnique();

        builder.Property(token => token.UserId).IsRequired();
        builder.Property(token => token.FamilyId).IsRequired();
        builder.Property(token => token.ExpiresAtUtc).IsRequired();
        builder.Property(token => token.CreatedAtUtc).IsRequired();

        builder.HasIndex(token => new { token.UserId, token.FamilyId, token.RevokedAtUtc })
            .HasDatabaseName("IX_RefreshTokens_User_Family_Revoked");

        builder.HasOne<UserAccount>()
            .WithMany()
            .HasForeignKey(token => token.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class UserAccessScopeConfiguration : IEntityTypeConfiguration<UserAccessScope>
{
    public void Configure(EntityTypeBuilder<UserAccessScope> builder)
    {
        builder.ToTable("UserAccessScopes", IdentityAccessDbContext.Schema);
        builder.HasKey(scope => scope.Id);

        builder.Property(scope => scope.UserId).IsRequired();
        builder.Property(scope => scope.ProjectId).IsRequired();
        builder.Property(scope => scope.LocaleCode).HasMaxLength(20);
        builder.Property(scope => scope.ContainerSelection).HasMaxLength(80).IsRequired();
        builder.Property(scope => scope.LocaleSelection).HasMaxLength(80).IsRequired();

        builder.HasIndex(scope => new { scope.UserId, scope.ProjectId, scope.EnvironmentId })
            .HasDatabaseName("IX_UserAccessScopes_User_Project_Env");

        builder.HasOne<UserAccount>()
            .WithMany()
            .HasForeignKey(scope => scope.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class UserPermissionOverrideConfiguration : IEntityTypeConfiguration<UserPermissionOverride>
{
    public void Configure(EntityTypeBuilder<UserPermissionOverride> builder)
    {
        builder.ToTable("UserPermissionOverrides", IdentityAccessDbContext.Schema);
        builder.HasKey(over => new { over.UserId, over.PermissionId });

        builder.Property(over => over.IsAllowed).IsRequired();
        builder.Property(over => over.UpdatedByUserId).IsRequired();
        builder.Property(over => over.UpdatedAtUtc).IsRequired();

        builder.HasOne<UserAccount>()
            .WithMany()
            .HasForeignKey(over => over.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<PermissionDefinition>()
            .WithMany()
            .HasForeignKey(over => over.PermissionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}