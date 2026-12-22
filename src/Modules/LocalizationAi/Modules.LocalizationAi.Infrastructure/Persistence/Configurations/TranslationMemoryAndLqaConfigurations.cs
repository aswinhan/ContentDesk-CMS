namespace Modules.LocalizationAi.Infrastructure.Persistence.Configurations;

internal sealed class TranslationMemoryEntryConfiguration : IEntityTypeConfiguration<TranslationMemoryEntry>
{
    public void Configure(EntityTypeBuilder<TranslationMemoryEntry> builder)
    {
        builder.ToTable("TranslationMemoryEntries", LocalizationAiDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.ScopeType)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(entity => entity.ProjectId);
        builder.Property(entity => entity.SourceLocale).HasMaxLength(16).IsRequired();
        builder.Property(entity => entity.TargetLocale).HasMaxLength(16).IsRequired();
        builder.Property(entity => entity.SourceTextHash).HasColumnType("binary(32)").IsRequired();
        builder.Property(entity => entity.SourceText).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.ApprovedTargetText).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.UsageCount).IsRequired();
        builder.Property(entity => entity.ApprovedByUserId);
        builder.Property(entity => entity.ApprovedByName).HasMaxLength(120).IsRequired();
        builder.Property(entity => entity.ApprovedAtUtc).IsRequired();

        builder.HasIndex(entity => new { entity.SourceLocale, entity.TargetLocale, entity.SourceTextHash, entity.ProjectId })
            .HasDatabaseName("IX_TranslationMemory_Lookup");
    }
}

internal sealed class LqaReviewDecisionConfiguration : IEntityTypeConfiguration<LqaReviewDecision>
{
    public void Configure(EntityTypeBuilder<LqaReviewDecision> builder)
    {
        builder.ToTable("LqaReviewDecisions", LocalizationAiDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.ProjectId).IsRequired();
        builder.Property(entity => entity.EnvironmentId).IsRequired();
        builder.Property(entity => entity.StaticTextValueId).IsRequired();
        builder.Property(entity => entity.ReviewerUserId).IsRequired();
        builder.Property(entity => entity.Decision)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();
        builder.Property(entity => entity.AiConfidenceScoreSnapshot).HasColumnType("tinyint");
        builder.Property(entity => entity.RuleQaSnapshotJson)
            .HasColumnName("RuleQaSnapshot")
            .HasColumnType("json")
            .IsRequired();
        builder.Property(entity => entity.Notes).HasMaxLength(1000);
        builder.Property(entity => entity.CreatedAtUtc).IsRequired();

        builder.HasIndex(entity => new { entity.StaticTextValueId, entity.CreatedAtUtc })
            .IsDescending(false, true)
            .HasDatabaseName("IX_LqaReviewDecisions_Value_CreatedDesc");
    }
}
