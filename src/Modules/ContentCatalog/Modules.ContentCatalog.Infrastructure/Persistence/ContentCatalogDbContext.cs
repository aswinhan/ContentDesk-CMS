namespace Modules.ContentCatalog.Infrastructure.Persistence;

public sealed class ContentCatalogDbContext(
    DbContextOptions<ContentCatalogDbContext> options,
    ICurrentUserContext? currentUserContext = null)
    : BaseModuleDbContext(options)
{
    public const string Schema = "catalog";

    private bool IsAdminScope => currentUserContext?.IsAdmin ?? false;

    private Guid[] AllowedProjectIds => currentUserContext is null
        ? []
        : [.. currentUserContext.AccessibleProjectIds];

    private Guid[] AllowedEnvironmentIds => currentUserContext is null
        ? []
        : [.. currentUserContext.AccessibleEnvironmentIds];

    protected override string SchemaName => Schema;

    public DbSet<StaticTextKey> StaticTextKeys => Set<StaticTextKey>();
    public DbSet<StaticTextValue> StaticTextValues => Set<StaticTextValue>();
    public DbSet<StaticTextValueRevision> StaticTextValueRevisions => Set<StaticTextValueRevision>();
    public DbSet<SvgImageKey> SvgImageKeys => Set<SvgImageKey>();
    public DbSet<SvgImageVariant> SvgImageVariants => Set<SvgImageVariant>();
    public DbSet<ExcelImportBatch> ExcelImportBatches => Set<ExcelImportBatch>();
    public DbSet<ExcelImportConflict> ExcelImportConflicts => Set<ExcelImportConflict>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);

        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ContentCatalogDbContext).Assembly);

        modelBuilder.Entity<StaticTextKey>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                entity => IsAdminScope ||
                    (AllowedProjectIds.Contains(entity.ProjectId) &&
                     AllowedEnvironmentIds.Contains(entity.EnvironmentId)));

        modelBuilder.Entity<StaticTextValue>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                entity => IsAdminScope ||
                    (AllowedProjectIds.Contains(entity.ProjectId) &&
                     AllowedEnvironmentIds.Contains(entity.EnvironmentId)));

        modelBuilder.Entity<SvgImageKey>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                entity => IsAdminScope ||
                    (AllowedProjectIds.Contains(entity.ProjectId) &&
                     AllowedEnvironmentIds.Contains(entity.EnvironmentId)));

        modelBuilder.Entity<SvgImageVariant>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                entity => IsAdminScope ||
                    (AllowedProjectIds.Contains(entity.ProjectId) &&
                     AllowedEnvironmentIds.Contains(entity.EnvironmentId)));

        modelBuilder.Entity<ExcelImportBatch>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                entity => IsAdminScope ||
                    (AllowedProjectIds.Contains(entity.ProjectId) &&
                     AllowedEnvironmentIds.Contains(entity.EnvironmentId)));
    }
}
