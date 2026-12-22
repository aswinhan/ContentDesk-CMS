namespace Modules.Workspace.Infrastructure.Services;

internal sealed class WorkspacePublicApiService(
    WorkspaceDbContext dbContext,
    HybridCache hybridCache) : IWorkspacePublicApi
{
    public static string ProdAliasCacheKey(Guid projectId) => $"workspace:prod-alias:{projectId:N}";
    public static string ProdAliasCacheTag(Guid projectId) => $"project:{projectId:N}:prod";

    public async Task<ProjectInfoDto?> GetProjectByIdAsync(Guid projectId, CancellationToken cancellationToken = default)
    {
        var project = await dbContext.Projects.IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)]).AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == projectId, cancellationToken);
        return project is null ? null : new ProjectInfoDto(project.Id, project.Name, project.Slug, project.ActiveProductionEnvironmentId, project.LocaleCount);
    }

    public async Task<ProjectInfoDto?> GetProjectBySlugAsync(string slug, CancellationToken cancellationToken = default)
    {
        var normalized = SlugHelper.NormalizeSlug(slug);
        var project = await dbContext.Projects.IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)]).AsNoTracking()
            .FirstOrDefaultAsync(p => p.Slug == normalized, cancellationToken);
        return project is null ? null : new ProjectInfoDto(project.Id, project.Name, project.Slug, project.ActiveProductionEnvironmentId, project.LocaleCount);
    }

    public async Task<EnvironmentInfoDto?> GetEnvironmentByIdAsync(Guid environmentId, CancellationToken cancellationToken = default)
    {
        var env = await dbContext.ProjectEnvironments.IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)]).AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == environmentId, cancellationToken);
        if (env is null) return null;
        var activeProdId = await ResolveActiveProductionEnvironmentIdAsync(env.ProjectId, cancellationToken);
        return new EnvironmentInfoDto(env.Id, env.ProjectId, env.Name, env.EnvironmentKind.ToString(), activeProdId == env.Id);
    }

    public async Task<IReadOnlyList<EnvironmentInfoDto>> GetEnvironmentsByProjectAsync(Guid projectId, CancellationToken cancellationToken = default)
    {
        var activeProdId = await ResolveActiveProductionEnvironmentIdAsync(projectId, cancellationToken);
        var envs = await dbContext.ProjectEnvironments.IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)]).AsNoTracking()
            .Where(e => e.ProjectId == projectId)
            .OrderBy(e => e.CreatedAtUtc)
            .ToListAsync(cancellationToken);
        return envs.Select(e => new EnvironmentInfoDto(e.Id, e.ProjectId, e.Name, e.EnvironmentKind.ToString(), activeProdId == e.Id)).ToArray();
    }

    public async Task<ContainerInfoDto?> GetContainerByIdAsync(Guid containerId, CancellationToken cancellationToken = default)
    {
        var ctr = await dbContext.Containers.IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)]).AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == containerId, cancellationToken);
        return ctr is null ? null : new ContainerInfoDto(ctr.Id, ctr.ProjectId, ctr.EnvironmentId, ctr.Name, ctr.Slug, ctr.Description);
    }

    public async Task<ContainerInfoDto?> GetContainerBySlugAsync(Guid environmentId, string slug, CancellationToken cancellationToken = default)
    {
        var normalized = SlugHelper.NormalizeSlug(slug);
        var ctr = await dbContext.Containers.IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)]).AsNoTracking()
            .FirstOrDefaultAsync(c => c.EnvironmentId == environmentId && c.Slug == normalized, cancellationToken);
        return ctr is null ? null : new ContainerInfoDto(ctr.Id, ctr.ProjectId, ctr.EnvironmentId, ctr.Name, ctr.Slug, ctr.Description);
    }

    public async Task<Guid?> ResolveActiveProductionEnvironmentIdAsync(Guid projectId, CancellationToken cancellationToken = default)
    {
        return await hybridCache.GetOrCreateAsync(
            ProdAliasCacheKey(projectId),
            async ct => await dbContext.Projects
                .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
                .AsNoTracking()
                .Where(p => p.Id == projectId)
                .Select(p => p.ActiveProductionEnvironmentId)
                .FirstOrDefaultAsync(ct),
            new HybridCacheEntryOptions
            {
                Expiration = TimeSpan.FromMinutes(15),
                LocalCacheExpiration = TimeSpan.FromMinutes(1)
            },
            [ProdAliasCacheTag(projectId)],
            cancellationToken);
    }

    public async Task<IReadOnlyList<SupportedLocaleInfoDto>> GetActiveSupportedLocalesAsync(CancellationToken cancellationToken = default)
    {
        var locales = await dbContext.SupportedLocales.AsNoTracking()
            .Where(locale => locale.IsActive)
            .OrderByDescending(locale => locale.IsMandatoryBase)
            .ThenBy(locale => locale.LocaleCode)
            .ToListAsync(cancellationToken);

        return locales.Select(locale => new SupportedLocaleInfoDto(
            locale.LocaleCode,
            locale.DisplayName,
            locale.IsMandatoryBase,
            locale.FallbackLocaleCode,
            locale.GetFallbackChain(),
            locale.IsActive)).ToArray();
    }
}