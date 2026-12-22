namespace Modules.ContentCatalog.Infrastructure.Persistence.Configurations;

internal sealed class SvgImageKeyConfiguration : IEntityTypeConfiguration<SvgImageKey>
{
    public void Configure(EntityTypeBuilder<SvgImageKey> builder)
    {
        builder.ToTable("SvgImageKeys", ContentCatalogDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.ProjectId).IsRequired();
        builder.Property(entity => entity.EnvironmentId).IsRequired();
        builder.Property(entity => entity.ContainerId).IsRequired();
        builder.Property(entity => entity.KeyIdentifier)
            .HasMaxLength(256)
            .UseCollation("SQL_Latin1_General_CP1_CI_AS")
            .IsRequired();
        builder.Property(entity => entity.Description).HasMaxLength(500);
        builder.Property(entity => entity.RowVersion).IsRowVersion();

        builder.HasIndex(entity => new { entity.ContainerId, entity.KeyIdentifier })
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_SvgImageKeys_Container_KeyIdentifier_Active");

        builder.HasIndex(entity => new { entity.ProjectId, entity.EnvironmentId, entity.IsDeleted })
            .HasDatabaseName("IX_SvgImageKeys_Project_Environment_IsDeleted");
    }
}

internal sealed class SvgImageVariantConfiguration : IEntityTypeConfiguration<SvgImageVariant>
{
    public void Configure(EntityTypeBuilder<SvgImageVariant> builder)
    {
        builder.ToTable("SvgImageVariants", ContentCatalogDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.SvgImageKeyId).IsRequired();
        builder.Property(entity => entity.ProjectId).IsRequired();
        builder.Property(entity => entity.EnvironmentId).IsRequired();
        builder.Property(entity => entity.LocaleCode).HasMaxLength(16).IsRequired();
        builder.Property(entity => entity.SanitizedSvgXml).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.Sha256Checksum).HasColumnType("char(64)").IsRequired();
        builder.Property(entity => entity.ByteSize).IsRequired();
        builder.Property(entity => entity.OriginalFileName).HasMaxLength(256).IsRequired();
        builder.Property(entity => entity.UploadedByUserId).IsRequired();
        builder.Property(entity => entity.UploadedAtUtc).IsRequired();

        builder.HasIndex(entity => new { entity.SvgImageKeyId, entity.LocaleCode })
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_SvgImageVariants_Key_Locale_Active");

        builder.HasOne<SvgImageKey>()
            .WithMany()
            .HasForeignKey(entity => entity.SvgImageKeyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class ExcelImportBatchConfiguration : IEntityTypeConfiguration<ExcelImportBatch>
{
    public void Configure(EntityTypeBuilder<ExcelImportBatch> builder)
    {
        builder.ToTable("ExcelImportBatches", ContentCatalogDbContext.Schema, table =>
            table.HasCheckConstraint("CK_ExcelImportBatches_DeletedCountZero", "[DeletedCount] = 0"));
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.ProjectId).IsRequired();
        builder.Property(entity => entity.EnvironmentId).IsRequired();
        builder.Property(entity => entity.ContainerId).IsRequired();
        builder.Property(entity => entity.FileName).HasMaxLength(256).IsRequired();
        builder.Property(entity => entity.InsertedCount).IsRequired();
        builder.Property(entity => entity.SkippedCount).IsRequired();
        builder.Property(entity => entity.ConflictCount).IsRequired();
        builder.Property(entity => entity.DeletedCount).IsRequired();
        builder.Property(entity => entity.Status)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(entity => entity.ImportedByUserId).IsRequired();
        builder.Property(entity => entity.CreatedAtUtc).IsRequired();

        builder.HasIndex(entity => new { entity.ContainerId, entity.CreatedAtUtc })
            .IsDescending(false, true)
            .HasDatabaseName("IX_ExcelImportBatches_Container_CreatedDesc");
    }
}

internal sealed class ExcelImportConflictConfiguration : IEntityTypeConfiguration<ExcelImportConflict>
{
    public void Configure(EntityTypeBuilder<ExcelImportConflict> builder)
    {
        builder.ToTable("ExcelImportConflicts", ContentCatalogDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.BatchId).IsRequired();
        builder.Property(entity => entity.StaticTextKeyId).IsRequired();
        builder.Property(entity => entity.LocaleCode).HasMaxLength(16).IsRequired();
        builder.Property(entity => entity.ExistingDbValue).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.UploadedExcelValue).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.Resolution)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.HasIndex(entity => new { entity.BatchId, entity.Resolution })
            .HasDatabaseName("IX_ExcelImportConflicts_Batch_Resolution");

        builder.HasOne<ExcelImportBatch>()
            .WithMany()
            .HasForeignKey(entity => entity.BatchId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
