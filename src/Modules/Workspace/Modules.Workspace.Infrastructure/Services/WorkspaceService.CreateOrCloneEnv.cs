namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService
{
    public async Task<Result<CreateEnvironmentResultDto>> CreateOrCloneEnvironmentAsync(
        Guid projectId,
        string name,
        bool copyContent,
        Guid? sourceEnvironmentId,
        string? notes,
        CancellationToken cancellationToken = default)
    {
        var project = await dbContext.Projects
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == projectId, cancellationToken);

        if (project is null)
        {
            return Result.Failure<CreateEnvironmentResultDto>(
                Error.NotFound("Workspace.ProjectNotFound", "Project was not found."));
        }

        var normalizedName = SlugHelper.NormalizeSlug(name);
        var exists = await dbContext.ProjectEnvironments
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(env => env.ProjectId == projectId && env.Name == normalizedName, cancellationToken);

        if (exists)
        {
            return Result.Failure<CreateEnvironmentResultDto>(
                Error.Conflict("Workspace.DuplicateEnvironment", $"Environment '{normalizedName}' already exists in '{project.Name}'."));
        }

        ProjectEnvironment? sourceEnv = null;
        if (copyContent)
        {
            sourceEnv = await dbContext.ProjectEnvironments
                .AsNoTracking()
                .FirstOrDefaultAsync(env => env.ProjectId == projectId && env.Id == sourceEnvironmentId, cancellationToken);

            if (sourceEnv is null)
            {
                return Result.Failure<CreateEnvironmentResultDto>(
                    Error.NotFound("Workspace.SourceEnvironmentNotFound", "Source environment was not found."));
            }
        }

        var envKind = normalizedName.StartsWith("prod", StringComparison.OrdinalIgnoreCase)
            ? EnvironmentKind.ProductionVersion
            : normalizedName.Contains("stage", StringComparison.OrdinalIgnoreCase)
                ? EnvironmentKind.Stage
                : EnvironmentKind.Dev;

        var newEnvId = Guid.NewGuid();
        var clonedLabel = copyContent && sourceEnv is not null ? $"Cloned from {sourceEnv.Name}" : "Empty Base";
        var newEnv = ProjectEnvironment.Create(
            newEnvId, projectId, normalizedName, envKind, copyContent ? sourceEnv?.Id : null, clonedLabel, notes);

        dbContext.ProjectEnvironments.Add(newEnv);

        var copiedContainerCount = 0;
        var containerIdMap = new Dictionary<Guid, Guid>();
        if (copyContent && sourceEnv is not null)
        {
            var sourceContainers = await dbContext.Containers
                .AsNoTracking()
                .Where(ctr => ctr.ProjectId == projectId && ctr.EnvironmentId == sourceEnv.Id)
                .ToListAsync(cancellationToken);

            foreach (var srcCtr in sourceContainers)
            {
                var targetContainerId = Guid.NewGuid();
                containerIdMap[srcCtr.Id] = targetContainerId;
                dbContext.Containers.Add(Container.Create(
                    targetContainerId, projectId, newEnvId, srcCtr.Name, srcCtr.Description));
                copiedContainerCount++;
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        var clonedKeyCount = 0;
        var clonedSvgCount = 0;
        if (copyContent && sourceEnv is not null && containerIdMap.Count > 0)
        {
            var cloneStats = await contentCatalogCloner.CloneEnvironmentContentAsync(
                projectId, sourceEnv.Id, newEnvId, containerIdMap, cancellationToken);
            clonedKeyCount = cloneStats.StaticTextKeysCopied;
            clonedSvgCount = cloneStats.SvgKeysCopied;
        }

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, newEnv.Id, newEnv.Name, null,
                copyContent ? "ENV_CLONE_COMPLETED" : "ENV_CREATED",
                $"env.{newEnv.Name}",
                copyContent && sourceEnv is not null ? sourceEnv.Name : "Empty Base",
                $"{newEnv.Name} ({copiedContainerCount} containers, {clonedKeyCount} keys, {clonedSvgCount} SVGs)",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"),
                notes),
            cancellationToken);

        return Result.Success(new CreateEnvironmentResultDto(
            $"job-env-{Guid.NewGuid():N}",
            MapEnvironmentDto(newEnv, false, copiedContainerCount, clonedKeyCount, clonedSvgCount, 0)));
    }
}