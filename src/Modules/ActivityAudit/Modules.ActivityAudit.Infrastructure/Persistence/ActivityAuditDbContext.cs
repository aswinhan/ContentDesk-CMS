namespace Modules.ActivityAudit.Infrastructure.Persistence;

public sealed class ActivityAuditDbContext(
    DbContextOptions<ActivityAuditDbContext> options,
    ICurrentUserContext? currentUserContext = null)
    : BaseModuleDbContext(options)
{
    public const string Schema = "audit";

    private bool IsAdminScope => currentUserContext?.IsAdmin ?? false;

    private Guid[] AllowedProjectIds => currentUserContext is null
        ? []
        : [.. currentUserContext.AccessibleProjectIds];

    private Guid[] AllowedEnvironmentIds => currentUserContext is null
        ? []
        : [.. currentUserContext.AccessibleEnvironmentIds];

    protected override string SchemaName => Schema;

    public DbSet<AuditLogEntry> AuditLogEntries => Set<AuditLogEntry>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);

        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ActivityAuditDbContext).Assembly);

        modelBuilder.Entity<AuditLogEntry>()
            .HasQueryFilter(
                nameof(QueryFilterName.EnvironmentScope),
                entry => IsAdminScope ||
                    (entry.ProjectId != null
                     && entry.ActorType != AuditActorRoleType.System
                     && !entry.ActionType.StartsWith("RBAC_")
                     && !entry.ActionType.StartsWith("ADMIN_")
                     && AllowedProjectIds.Contains(entry.ProjectId.Value)
                     && (entry.EnvironmentId == null || AllowedEnvironmentIds.Contains(entry.EnvironmentId.Value))));
    }
}
