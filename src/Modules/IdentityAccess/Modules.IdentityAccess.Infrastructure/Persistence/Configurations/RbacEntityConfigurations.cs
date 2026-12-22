namespace Modules.IdentityAccess.Infrastructure.Persistence.Configurations;

internal sealed class AllowedEmailDomainConfiguration : IEntityTypeConfiguration<AllowedEmailDomain>
{
    public void Configure(EntityTypeBuilder<AllowedEmailDomain> builder)
    {
        builder.ToTable("AllowedEmailDomains", IdentityAccessDbContext.Schema);
        builder.HasKey(domain => domain.Id);

        builder.Property(domain => domain.Domain).HasMaxLength(120).IsRequired();
        builder.HasIndex(domain => domain.Domain).IsUnique();

        builder.Property(domain => domain.Description).HasMaxLength(250).IsRequired();
        builder.Property(domain => domain.IsDefault).IsRequired();
        builder.Property(domain => domain.IsActive).IsRequired();
        builder.Property(domain => domain.CreatedAtUtc).IsRequired();
    }
}

internal sealed class RoleDefinitionConfiguration : IEntityTypeConfiguration<RoleDefinition>
{
    public void Configure(EntityTypeBuilder<RoleDefinition> builder)
    {
        builder.ToTable("RoleDefinitions", IdentityAccessDbContext.Schema);
        builder.HasKey(role => role.Id);

        builder.Property(role => role.RoleCode).HasMaxLength(50).IsRequired();
        builder.HasIndex(role => role.RoleCode).IsUnique();

        builder.Property(role => role.Name).HasMaxLength(80).IsRequired();
        builder.Property(role => role.Description).HasMaxLength(300).IsRequired();
        builder.Property(role => role.Tone).HasMaxLength(20).IsRequired();
    }
}

internal sealed class PermissionDefinitionConfiguration : IEntityTypeConfiguration<PermissionDefinition>
{
    public void Configure(EntityTypeBuilder<PermissionDefinition> builder)
    {
        builder.ToTable("PermissionDefinitions", IdentityAccessDbContext.Schema);
        builder.HasKey(perm => perm.Id);

        builder.Property(perm => perm.PermissionKey).HasMaxLength(100).IsRequired();
        builder.HasIndex(perm => perm.PermissionKey).IsUnique();

        builder.Property(perm => perm.Label).HasMaxLength(200).IsRequired();
        builder.Property(perm => perm.CategoryGroup).HasMaxLength(80).IsRequired();
        builder.Property(perm => perm.IsLockedToAdmin).IsRequired();
        builder.Property(perm => perm.IsLockedToAdminOrManager).IsRequired();
    }
}

internal sealed class RolePermissionConfiguration : IEntityTypeConfiguration<RolePermission>
{
    public void Configure(EntityTypeBuilder<RolePermission> builder)
    {
        builder.ToTable("RolePermissions", IdentityAccessDbContext.Schema);
        builder.HasKey(rp => new { rp.RoleId, rp.PermissionId });

        builder.Property(rp => rp.IsGranted).IsRequired();

        builder.HasOne<RoleDefinition>()
            .WithMany()
            .HasForeignKey(rp => rp.RoleId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<PermissionDefinition>()
            .WithMany()
            .HasForeignKey(rp => rp.PermissionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}