namespace Modules.ContentCatalog.Infrastructure.Persistence.Configurations;

internal sealed class StaticTextKeyConfiguration : IEntityTypeConfiguration<StaticTextKey>
{
    public void Configure(EntityTypeBuilder<StaticTextKey> builder)
    {
        builder.ToTable("StaticTextKeys", ContentCatalogDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.ProjectId).IsRequired();
        builder.Property(entity => entity.EnvironmentId).IsRequired();
        builder.Property(entity => entity.ContainerId).IsRequired();
        builder.Property(entity => entity.KeyIdentifier)
            .HasMaxLength(256)
            .UseCollation("SQL_Latin1_General_CP1_CI_AS")
            .IsRequired();
        builder.Property(entity => entity.ContextNotes).HasMaxLength(1000);
        builder.Property(entity => entity.MaxCharacterLimit);
        builder.Property(entity => entity.FormatMode)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();
        builder.Property(entity => entity.ProtectedTokensJson)
            .HasColumnName("ProtectedTokens")
            .HasColumnType("json")
            .IsRequired();
        builder.Property(entity => entity.SourceValueHash)
            .HasColumnType("binary(32)")
            .IsRequired();
        builder.Property(entity => entity.RowVersion).IsRowVersion();

        builder.HasIndex(entity => new { entity.ContainerId, entity.KeyIdentifier })
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_StaticTextKeys_Container_KeyIdentifier_Active");

        builder.HasIndex(entity => new { entity.ProjectId, entity.EnvironmentId, entity.IsDeleted })
            .HasDatabaseName("IX_StaticTextKeys_Project_Environment_IsDeleted");
    }
}

internal sealed class StaticTextValueConfiguration : IEntityTypeConfiguration<StaticTextValue>
{
    public void Configure(EntityTypeBuilder<StaticTextValue> builder)
    {
        builder.ToTable("StaticTextValues", ContentCatalogDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.StaticTextKeyId).IsRequired();
        builder.Property(entity => entity.ProjectId).IsRequired();
        builder.Property(entity => entity.EnvironmentId).IsRequired();
        builder.Property(entity => entity.LocaleCode).HasMaxLength(16).IsRequired();
        builder.Property(entity => entity.ValueText).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.ValueHash).HasColumnType("binary(32)").IsRequired();
        builder.Property(entity => entity.Status)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();
        builder.Property(entity => entity.ConfidenceScore).HasColumnType("tinyint");
        builder.Property(entity => entity.RuleQaFlagsJson)
            .HasColumnName("RuleQaFlags")
            .HasColumnType("json")
            .IsRequired();
        builder.Property(entity => entity.IsOutdated).IsRequired();
        builder.Property(entity => entity.Version).IsRequired();
        builder.Property(entity => entity.RowVersion).IsRowVersion();
        builder.Property(entity => entity.UpdatedByUserId);

        builder.HasIndex(entity => new { entity.StaticTextKeyId, entity.LocaleCode })
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_StaticTextValues_Key_Locale_Active");

        builder.HasIndex(entity => new { entity.ProjectId, entity.EnvironmentId, entity.Status, entity.LocaleCode })
            .IncludeProperties(entity => new { entity.StaticTextKeyId, entity.IsOutdated, entity.ConfidenceScore })
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("IX_StaticTextValues_Scope_Status_Locale_Covering");

        builder.HasOne<StaticTextKey>()
            .WithMany()
            .HasForeignKey(entity => entity.StaticTextKeyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class StaticTextValueRevisionConfiguration : IEntityTypeConfiguration<StaticTextValueRevision>
{
    public void Configure(EntityTypeBuilder<StaticTextValueRevision> builder)
    {
        builder.ToTable("StaticTextValueRevisions", ContentCatalogDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.StaticTextValueId).IsRequired();
        builder.Property(entity => entity.Version).IsRequired();
        builder.Property(entity => entity.ValueText).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.Status)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();
        builder.Property(entity => entity.ChangedByUserId);
        builder.Property(entity => entity.ChangedByActorType)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(entity => entity.ChangeReason).HasMaxLength(1000);
        builder.Property(entity => entity.CreatedAtUtc).IsRequired();

        builder.HasIndex(entity => new { entity.StaticTextValueId, entity.Version })
            .IsDescending(false, true)
            .HasDatabaseName("IX_StaticTextValueRevisions_Value_VersionDesc");

        builder.HasOne<StaticTextValue>()
            .WithMany()
            .HasForeignKey(entity => entity.StaticTextValueId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
