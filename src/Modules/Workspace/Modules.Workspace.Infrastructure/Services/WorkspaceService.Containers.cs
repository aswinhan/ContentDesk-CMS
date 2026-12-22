namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService
{
    public async Task<Result<IReadOnlyList<ContainerDto>>> GetEnvironmentContainersAsync(
        Guid projectId,
        Guid environmentId,
        CancellationToken cancellationToken = default)
    {
        var envExists = await dbContext.ProjectEnvironments
            .AsNoTracking()
            .AnyAsync(e => e.ProjectId == projectId && e.Id == environmentId, cancellationToken);

        if (!envExists)
        {
            return Result.Failure<IReadOnlyList<ContainerDto>>(
                Error.NotFound("Workspace.EnvironmentNotFound", "Environment was not found or outside your scope."));
        }

        var containers = await dbContext.Containers
            .AsNoTracking()
            .Where(c => c.ProjectId == projectId && c.EnvironmentId == environmentId)
            .OrderBy(c => c.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var stats = await contentCatalogReadApi.GetContainerStatsAsync(
            containers.Select(c => c.Id), cancellationToken);

        return Result.Success<IReadOnlyList<ContainerDto>>(
            containers.Select((ctr, idx) =>
            {
                var itemStats = stats.GetValueOrDefault(ctr.Id);
                return MapContainerDto(
                    ctr,
                    ContainerSlotColors[idx % ContainerSlotColors.Length],
                    itemStats?.StaticTextCount ?? 0,
                    itemStats?.SvgCount ?? 0,
                    itemStats?.PendingLqaCount ?? 0);
            }).ToArray());
    }

    public async Task<CheckNameDto> CheckContainerNameAsync(
        Guid environmentId,
        string name,
        CancellationToken cancellationToken = default)
    {
        var slug = SlugHelper.NormalizeSlug(name);
        if (slug.Length < 2)
        {
            return new CheckNameDto(false, slug);
        }

        var exists = await dbContext.Containers
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(c => c.EnvironmentId == environmentId && (c.Name == slug || c.Slug == slug), cancellationToken);

        return new CheckNameDto(!exists, slug);
    }

    public async Task<Result<ContainerDto>> CreateContainerAsync(
        Guid projectId,
        Guid environmentId,
        string name,
        string description,
        CancellationToken cancellationToken = default)
    {
        var env = await dbContext.ProjectEnvironments.AsNoTracking()
            .FirstOrDefaultAsync(e => e.ProjectId == projectId && e.Id == environmentId, cancellationToken);
        if (env is null)
        {
            return Result.Failure<ContainerDto>(Error.NotFound("Workspace.EnvironmentNotFound", "Environment was not found."));
        }

        var slug = SlugHelper.NormalizeSlug(name);
        var exists = await dbContext.Containers
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(c => c.EnvironmentId == environmentId && (c.Name == slug || c.Slug == slug), cancellationToken);

        if (exists)
        {
            return Result.Failure<ContainerDto>(Error.Conflict("Workspace.DuplicateContainer", $"Container '{slug}' already exists in '{env.Name}'."));
        }

        var container = Container.Create(Guid.NewGuid(), projectId, environmentId, name, description);
        dbContext.Containers.Add(container);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, projectId, null, environmentId, env.Name, container.Id,
                "CONTAINER_CREATE", $"container.{container.Slug}", "—", container.Slug,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(MapContainerDto(container, "sky"));
    }

    private static ContainerDto MapContainerDto(
        Container ctr,
        string slotColor,
        int staticTextCount = 0,
        int svgCount = 0,
        int pendingLqa = 0) =>
        new(
            ctr.Id.ToString("D"), ctr.ProjectId.ToString("D"), ctr.EnvironmentId.ToString("D"),
            ctr.Slug, ctr.Name, ctr.Description,
            staticTextCount, svgCount, pendingLqa, 100, new ContainerSegmentBreakdownDto(100, 0, 0),
            slotColor, "statictext",
            (ctr.UpdatedAtUtc ?? ctr.CreatedAtUtc).ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture));
}