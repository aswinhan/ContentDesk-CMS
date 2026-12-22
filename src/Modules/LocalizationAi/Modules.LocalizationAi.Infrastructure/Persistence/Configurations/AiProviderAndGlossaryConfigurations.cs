namespace Modules.LocalizationAi.Infrastructure.Persistence.Configurations;

internal sealed class AiProviderConfigurationConfiguration : IEntityTypeConfiguration<AiProviderConfiguration>
{
    public void Configure(EntityTypeBuilder<AiProviderConfiguration> builder)
    {
        builder.ToTable("AiProviderConfigurations", LocalizationAiDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.ProviderName)
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();
        builder.Property(entity => entity.ModelDeploymentName).HasMaxLength(120).IsRequired();
        builder.Property(entity => entity.EndpointUrl).HasMaxLength(500).IsRequired();
        builder.Property(entity => entity.EncryptedApiKey).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.MaskedApiKeyPreview).HasMaxLength(80).IsRequired();
        builder.Property(entity => entity.Temperature).HasColumnType("decimal(3,2)").IsRequired();
        builder.Property(entity => entity.DefaultFormality).HasMaxLength(100).IsRequired();
        builder.Property(entity => entity.EnforceSymbolLock).IsRequired();
        builder.Property(entity => entity.EnforceHumanLqaGate).IsRequired();
        builder.Property(entity => entity.ConnectionStatus).HasMaxLength(24).IsRequired();
        builder.Property(entity => entity.LastLatencyMs).IsRequired();
        builder.Property(entity => entity.LastTestedAtUtc);
        builder.Property(entity => entity.UpdatedByUserId);
        builder.Property(entity => entity.UpdatedAtUtc).IsRequired();
    }
}

internal sealed class GlossaryTermConfiguration : IEntityTypeConfiguration<GlossaryTerm>
{
    public void Configure(EntityTypeBuilder<GlossaryTerm> builder)
    {
        builder.ToTable("GlossaryTerms", LocalizationAiDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.ScopeType)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(entity => entity.ProjectId);
        builder.Property(entity => entity.TermText).HasMaxLength(200).IsRequired();
        builder.Property(entity => entity.RuleType)
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired();
        builder.Property(entity => entity.ApprovedTranslationsJson)
            .HasColumnName("ApprovedTranslations")
            .HasColumnType("json")
            .IsRequired();
        builder.Property(entity => entity.ForbiddenReplacement).HasMaxLength(200);
        builder.Property(entity => entity.Domain).HasMaxLength(80).IsRequired();
        builder.Property(entity => entity.UsageCount).IsRequired();
        builder.Property(entity => entity.IsActive).IsRequired();

        builder.HasIndex(entity => new { entity.TermText, entity.RuleType })
            .IsUnique()
            .HasFilter("[ProjectId] IS NULL AND [IsDeleted] = 0")
            .HasDatabaseName("UX_GlossaryTerms_Global_Term_Rule");

        builder.HasIndex(entity => new { entity.ProjectId, entity.TermText, entity.RuleType })
            .IsUnique()
            .HasFilter("[ProjectId] IS NOT NULL AND [IsDeleted] = 0")
            .HasDatabaseName("UX_GlossaryTerms_Project_Term_Rule");
    }
}
