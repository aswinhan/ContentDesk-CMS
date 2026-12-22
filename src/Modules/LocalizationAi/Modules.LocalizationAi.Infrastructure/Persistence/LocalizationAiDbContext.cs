namespace Modules.LocalizationAi.Infrastructure.Persistence;

public sealed class LocalizationAiDbContext(DbContextOptions<LocalizationAiDbContext> options)
    : BaseModuleDbContext(options)
{
    public const string Schema = "ai";

    protected override string SchemaName => Schema;

    public DbSet<AiProviderConfiguration> AiProviderConfigurations => Set<AiProviderConfiguration>();
    public DbSet<GlossaryTerm> GlossaryTerms => Set<GlossaryTerm>();
    public DbSet<TranslationMemoryEntry> TranslationMemoryEntries => Set<TranslationMemoryEntry>();
    public DbSet<LqaReviewDecision> LqaReviewDecisions => Set<LqaReviewDecision>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(LocalizationAiDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
