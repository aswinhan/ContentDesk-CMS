namespace Modules.Workspace.Infrastructure.Persistence;

public sealed class WorkspaceDbContext(
    DbContextOptions<WorkspaceDbContext> options,
    ICurrentUserContext? currentUserContext = null)
    : BaseModuleDbContext(options)
{
    public const string Schema = "workspace";

    private bool IsAdminScope => currentUserContext?.IsAdmin ?? false;

    private Guid[] AllowedProjectIds => currentUserContext is null
        ? []
        : [.. currentUserContext.AccessibleProjectIds];

    private Guid[] AllowedEnvironmentIds => currentUserContext is null
        ? []
        : [.. currentUserContext.AccessibleEnvironmentIds];

    protected override string SchemaName => Schema;

    public DbSet<SupportedLocale> SupportedLocales => Set<SupportedLocale>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<ProjectEnvironment> ProjectEnvironments => Set<ProjectEnvironment>();
    public DbSet<Container> Containers => Set<Container>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);

        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(WorkspaceDbContext).Assembly);

        modelBuilder.Entity<Project>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                project => IsAdminScope || AllowedProjectIds.Contains(project.Id));

        modelBuilder.Entity<ProjectEnvironment>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                environment => IsAdminScope ||
                    (AllowedProjectIds.Contains(environment.ProjectId) &&
                     AllowedEnvironmentIds.Contains(environment.Id)));

        modelBuilder.Entity<Container>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                container => IsAdminScope ||
                    (AllowedProjectIds.Contains(container.ProjectId) &&
                     AllowedEnvironmentIds.Contains(container.EnvironmentId)));
    }
}
