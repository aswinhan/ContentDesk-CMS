namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService(
    WorkspaceDbContext dbContext,
    ICurrentUserContext currentUserContext,
    IActivityAuditPublicApi auditApi,
    IEnvironmentReleaseReadinessProvider contentReadinessProvider,
    ILqaReleaseReadinessProvider lqaReadinessProvider,
    ILqaSummaryProvider lqaSummaryProvider,
    IContentCatalogCloner contentCatalogCloner,
    IContentCatalogReadApi contentCatalogReadApi,
    HybridCache hybridCache) : IWorkspaceService
{
    private static readonly string[] SlotColors = ["sky", "mint", "peach"];
    private static readonly string[] ContainerSlotColors = ["sky", "mint", "peach", "cream"];

    public async Task<IReadOnlyList<ProjectDto>> GetScopedProjectsAsync(CancellationToken cancellationToken = default)
    {
        var projects = await dbContext.Projects
            .AsNoTracking()
            .OrderBy(project => project.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var projectIds = projects.Select(p => p.Id).ToArray();
        var envCounts = await dbContext.ProjectEnvironments
            .AsNoTracking()
            .Where(env => projectIds.Contains(env.ProjectId))
            .GroupBy(env => env.ProjectId)
            .Select(group => new { ProjectId = group.Key, Count = group.Count() })
            .ToDictionaryAsync(item => item.ProjectId, item => item.Count, cancellationToken);

        var envNames = await dbContext.ProjectEnvironments
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(env => projectIds.Contains(env.ProjectId))
            .Select(env => new { env.Id, env.Name })
            .ToDictionaryAsync(item => item.Id, item => item.Name, cancellationToken);

        IReadOnlyDictionary<Guid, int> pendingLqaByProject = currentUserContext.HasPermission(PermissionKey.LqaReview)
            ? (await lqaSummaryProvider.GetScopedSummaryAsync(
                currentUserContext.AccessibleProjectIds,
                currentUserContext.AccessibleEnvironmentIds,
                currentUserContext.IsAdmin,
                previewTake: 0,
                cancellationToken)).PendingCountByProject
            : new Dictionary<Guid, int>();

        return projects.Select((project, index) => MapProjectDto(
            project,
            envCounts.GetValueOrDefault(project.Id, 0),
            project.ActiveProductionEnvironmentId.HasValue
                ? envNames.GetValueOrDefault(project.ActiveProductionEnvironmentId.Value, "prod-v1")
                : "prod-v1",
            SlotColors[index % SlotColors.Length],
            pendingLqaByProject.GetValueOrDefault(project.Id, 0)))
            .ToArray();
    }

    public async Task<CheckNameDto> CheckProjectNameAsync(string name, CancellationToken cancellationToken = default)
    {
        var trimmed = (name ?? string.Empty).Trim();
        var normalizedSlug = SlugHelper.NormalizeSlug(trimmed);
        if (normalizedSlug.Length < 2)
        {
            return new CheckNameDto(false, normalizedSlug);
        }

        var exists = await dbContext.Projects
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(project => project.Name == trimmed || project.Slug == normalizedSlug, cancellationToken);

        return new CheckNameDto(!exists, normalizedSlug);
    }

    public async Task<Result<ProjectDto>> CreateProjectAsync(
        string name,
        string description,
        int localeCount,
        CancellationToken cancellationToken = default)
    {
        var trimmed = name.Trim();
        var normalizedSlug = SlugHelper.NormalizeSlug(trimmed);
        var exists = await dbContext.Projects
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(project => project.Name == trimmed || project.Slug == normalizedSlug, cancellationToken);

        if (exists)
        {
            return Result.Failure<ProjectDto>(
                Error.Conflict("Workspace.DuplicateProject", $"A project named '{trimmed}' already exists."));
        }

        var projectId = Guid.NewGuid();
        var devId = Guid.NewGuid();
        var stageId = Guid.NewGuid();
        var prodId = Guid.NewGuid();

        var project = Project.Create(projectId, trimmed, description, localeCount);
        project.SetActiveProductionEnvironment(prodId);

        var devEnv = ProjectEnvironment.Create(devId, projectId, "dev", EnvironmentKind.Dev, null, "Base");
        var stageEnv = ProjectEnvironment.Create(stageId, projectId, "stage", EnvironmentKind.Stage, devId, "Cloned from dev");
        var prodEnv = ProjectEnvironment.Create(prodId, projectId, "prod-v1", EnvironmentKind.ProductionVersion, stageId, "Initial Release");

        dbContext.Projects.Add(project);
        dbContext.ProjectEnvironments.AddRange(devEnv, stageEnv, prodEnv);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId,
                currentUserContext.Email ?? "system@in.abb.com",
                currentUserContext.Email,
                AuditActorType.Human,
                project.Id,
                project.Name,
                devEnv.Id,
                devEnv.Name,
                null,
                "PROJECT_CREATE",
                $"project.{project.Slug}",
                "—",
                $"{project.Name} (en-US base locked)",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                null),
            cancellationToken);

        return Result.Success(MapProjectDto(project, 3, prodEnv.Name, "sky"));
    }

    private static ProjectDto MapProjectDto(
        Project project,
        int envCount,
        string activeProdLabel,
        string slotColor,
        int pendingLqaCount = 0) =>
        new(
            project.Id.ToString("D"),
            project.Slug,
            project.Name,
            project.Description,
            project.ActiveProductionEnvironmentId?.ToString("D") ?? string.Empty,
            activeProdLabel,
            envCount,
            0,
            0,
            project.LocaleCount,
            100,
            new SegmentBreakdownDto(100, 0, 0),
            pendingLqaCount,
            ["AR"],
            "cpu",
            slotColor);
}