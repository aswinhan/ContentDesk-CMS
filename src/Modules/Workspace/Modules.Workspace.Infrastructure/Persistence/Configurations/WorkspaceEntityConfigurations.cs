namespace Modules.Workspace.Infrastructure.Persistence.Configurations;

internal sealed class SupportedLocaleConfiguration : IEntityTypeConfiguration<SupportedLocale>
{
    public void Configure(EntityTypeBuilder<SupportedLocale> builder)
    {
        builder.ToTable("SupportedLocales", WorkspaceDbContext.Schema, table =>
            table.HasCheckConstraint(
                "CK_SupportedLocales_MandatoryBaseOnlyEnUs",
                "[IsMandatoryBase] = 0 OR [LocaleCode] = 'en-US'"));

        builder.HasKey(locale => locale.LocaleCode);
        builder.Property(locale => locale.LocaleCode).HasMaxLength(20).IsRequired();
        builder.Property(locale => locale.DisplayName).HasMaxLength(120).IsRequired();
        builder.Property(locale => locale.IsMandatoryBase).IsRequired();
        builder.Property(locale => locale.FallbackLocaleCode).HasMaxLength(20);
        builder.Property(locale => locale.FallbackChainJson).HasColumnType("json").IsRequired();
        builder.Property(locale => locale.IsActive).IsRequired();
    }
}

internal sealed class ProjectConfiguration : IEntityTypeConfiguration<Project>
{
    public void Configure(EntityTypeBuilder<Project> builder)
    {
        builder.ToTable("Projects", WorkspaceDbContext.Schema);
        builder.HasKey(project => project.Id);

        builder.Property(project => project.Name).HasMaxLength(80).IsRequired();
        builder.Property(project => project.Slug).HasMaxLength(80).IsRequired();
        builder.Property(project => project.Description).HasMaxLength(300).IsRequired();
        builder.Property(project => project.LocaleCount).IsRequired();
        builder.Property(project => project.RowVersion).IsRowVersion();

        builder.HasIndex(project => project.Name)
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_Projects_Name_Active");

        builder.HasIndex(project => project.Slug)
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_Projects_Slug_Active");
    }
}

internal sealed class ProjectEnvironmentConfiguration : IEntityTypeConfiguration<ProjectEnvironment>
{
    public void Configure(EntityTypeBuilder<ProjectEnvironment> builder)
    {
        builder.ToTable("ProjectEnvironments", WorkspaceDbContext.Schema);
        builder.HasKey(env => env.Id);

        builder.Property(env => env.ProjectId).IsRequired();
        builder.Property(env => env.Name).HasMaxLength(64).IsRequired();
        builder.Property(env => env.EnvironmentKind).HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(env => env.ClonedFromLabel).HasMaxLength(100).IsRequired();
        builder.Property(env => env.CloneNotes).HasMaxLength(300);
        builder.Property(env => env.IsCloning).IsRequired();

        builder.HasIndex(env => new { env.ProjectId, env.Name })
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_ProjectEnvironments_Project_Name_Active");

        builder.HasOne<Project>()
            .WithMany()
            .HasForeignKey(env => env.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class ContainerConfiguration : IEntityTypeConfiguration<Container>
{
    public void Configure(EntityTypeBuilder<Container> builder)
    {
        builder.ToTable("Containers", WorkspaceDbContext.Schema);
        builder.HasKey(container => container.Id);

        builder.Property(container => container.ProjectId).IsRequired();
        builder.Property(container => container.EnvironmentId).IsRequired();
        builder.Property(container => container.Name).HasMaxLength(80).IsRequired();
        builder.Property(container => container.Slug).HasMaxLength(80).IsRequired();
        builder.Property(container => container.Description).HasMaxLength(300).IsRequired();

        builder.HasIndex(container => new { container.EnvironmentId, container.Name })
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_Containers_Environment_Name_Active");

        builder.HasIndex(container => new { container.EnvironmentId, container.Slug })
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_Containers_Environment_Slug_Active");

        builder.HasOne<Project>()
            .WithMany()
            .HasForeignKey(container => container.ProjectId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.HasOne<ProjectEnvironment>()
            .WithMany()
            .HasForeignKey(container => container.EnvironmentId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}