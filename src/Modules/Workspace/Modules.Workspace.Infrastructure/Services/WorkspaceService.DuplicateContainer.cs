namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService
{
    public async Task<Result<DuplicateContainerResultDto>> DuplicateContainerAsync(
        Guid projectId,
        Guid environmentId,
        Guid sourceContainerId,
        string name,
        string description,
        CancellationToken cancellationToken = default)
    {
        var source = await dbContext.Containers.AsNoTracking()
            .FirstOrDefaultAsync(c => c.ProjectId == projectId && c.EnvironmentId == environmentId && c.Id == sourceContainerId, cancellationToken);
        if (source is null)
        {
            return Result.Failure<DuplicateContainerResultDto>(Error.NotFound("Workspace.ContainerNotFound", "Source container was not found."));
        }

        var targetName = string.IsNullOrWhiteSpace(name) ? $"{source.Slug}-copy" : name;
        var slug = SlugHelper.NormalizeSlug(targetName);
        var exists = await dbContext.Containers
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(c => c.EnvironmentId == environmentId && c.Slug == slug, cancellationToken);

        if (exists)
        {
            return Result.Failure<DuplicateContainerResultDto>(Error.Conflict("Workspace.DuplicateContainer", $"Container '{slug}' already exists."));
        }

        var duplicated = Container.Create(
            Guid.NewGuid(), projectId, environmentId, targetName, string.IsNullOrWhiteSpace(description) ? source.Description : description);

        dbContext.Containers.Add(duplicated);
        await dbContext.SaveChangesAsync(cancellationToken);

        var cloneStats = await contentCatalogCloner.CloneContainerContentAsync(
            projectId, environmentId, sourceContainerId, duplicated.Id, cancellationToken);

        return Result.Success(new DuplicateContainerResultDto(
            $"job-ctr-dup-{Guid.NewGuid():N}",
            MapContainerDto(duplicated, "mint", cloneStats.StaticTextKeysCopied, cloneStats.SvgKeysCopied)));
    }
}