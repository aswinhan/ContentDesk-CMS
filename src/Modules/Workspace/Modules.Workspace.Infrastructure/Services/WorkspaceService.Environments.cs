namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService
{
    public async Task<Result<IReadOnlyList<EnvironmentDto>>> GetProjectEnvironmentsAsync(
        Guid projectId,
        CancellationToken cancellationToken = default)
    {
        var project = await dbContext.Projects
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == projectId, cancellationToken);

        if (project is null)
        {
            return Result.Failure<IReadOnlyList<EnvironmentDto>>(
                Error.NotFound("Workspace.ProjectNotFound", "Project was not found or outside your scope."));
        }

        var envs = await dbContext.ProjectEnvironments
            .AsNoTracking()
            .Where(env => env.ProjectId == projectId)
            .OrderByDescending(env => env.Id == project.ActiveProductionEnvironmentId)
            .ThenBy(env => env.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var envIds = envs.Select(e => e.Id).ToArray();
        var containerCounts = await dbContext.Containers
            .AsNoTracking()
            .Where(ctr => envIds.Contains(ctr.EnvironmentId))
            .GroupBy(ctr => ctr.EnvironmentId)
            .Select(g => new { EnvId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.EnvId, x => x.Count, cancellationToken);

        var envStats = await contentCatalogReadApi.GetEnvironmentStatsAsync(envIds, cancellationToken);

        var items = envs.Select(env =>
        {
            var stats = envStats.GetValueOrDefault(env.Id);
            return MapEnvironmentDto(
                env,
                project.ActiveProductionEnvironmentId == env.Id,
                containerCounts.GetValueOrDefault(env.Id, 0),
                stats?.StaticTextCount ?? 0,
                stats?.SvgCount ?? 0,
                stats?.BlockingRuleQaErrors ?? 0);
        }).ToArray();

        return Result.Success<IReadOnlyList<EnvironmentDto>>(items);
    }

    public async Task<CheckEnvironmentNameDto> CheckEnvironmentNameAsync(
        Guid projectId,
        string name,
        CancellationToken cancellationToken = default)
    {
        var normalized = SlugHelper.NormalizeSlug(name);
        if (normalized.Length < 2)
        {
            return new CheckEnvironmentNameDto(false, normalized);
        }

        var exists = await dbContext.ProjectEnvironments
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(env => env.ProjectId == projectId && env.Name == normalized, cancellationToken);

        return new CheckEnvironmentNameDto(!exists, normalized);
    }

    private static EnvironmentDto MapEnvironmentDto(
        ProjectEnvironment env,
        bool isActiveProduction,
        int containerCount,
        int keyCount = 0,
        int svgCount = 0,
        int pendingChecksErrors = 0)
    {
        var (statusKind, statusLabel) = isActiveProduction
            ? ("active_prod", "Active Production")
            : env.EnvironmentKind switch
            {
                EnvironmentKind.ProductionVersion => ("rollback_target", "Rollback Target"),
                EnvironmentKind.Stage => ("ready_release", "Ready for Release"),
                _ => ("active_dev", "Active Dev")
            };

        return new EnvironmentDto(
            env.Id.ToString("D"),
            env.ProjectId.ToString("D"),
            env.Name,
            isActiveProduction,
            env.IsCloning,
            env.ClonedFromLabel,
            containerCount,
            keyCount,
            svgCount,
            statusKind,
            statusLabel,
            pendingChecksErrors,
            (env.UpdatedAtUtc ?? env.CreatedAtUtc).ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture));
    }
}