namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed class CatalogGuardHelper(
    IWorkspacePublicApi workspacePublicApi,
    ICurrentUserContext currentUserContext,
    HybridCache hybridCache,
    TimeProvider timeProvider)
{
    private static readonly HtmlSanitizer RichHtmlSanitizer = CreateRichHtmlSanitizer();

    public async Task<Result<(ProjectInfoDto Project, EnvironmentInfoDto Environment, ContainerInfoDto Container, bool IsActiveProduction)>> ValidateScopeAndHotfixAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string? mandatoryReason,
        bool enforceHotfixGuard,
        CancellationToken cancellationToken)
    {
        var project = await workspacePublicApi.GetProjectByIdAsync(projectId, cancellationToken);
        if (project is null)
        {
            return Result.Failure<(ProjectInfoDto, EnvironmentInfoDto, ContainerInfoDto, bool)>(
                Error.NotFound("Catalog.ProjectNotFound", "Project was not found."));
        }

        var environment = await workspacePublicApi.GetEnvironmentByIdAsync(environmentId, cancellationToken);
        if (environment is null || environment.ProjectId != projectId)
        {
            return Result.Failure<(ProjectInfoDto, EnvironmentInfoDto, ContainerInfoDto, bool)>(
                Error.NotFound("Catalog.EnvironmentNotFound", "Environment was not found in the specified project."));
        }

        var container = await workspacePublicApi.GetContainerByIdAsync(containerId, cancellationToken);
        if (container is null || container.ProjectId != projectId || container.EnvironmentId != environmentId)
        {
            return Result.Failure<(ProjectInfoDto, EnvironmentInfoDto, ContainerInfoDto, bool)>(
                Error.NotFound("Catalog.ContainerNotFound", "Container was not found in the specified environment."));
        }

        var activeProdEnvId = await workspacePublicApi.ResolveActiveProductionEnvironmentIdAsync(projectId, cancellationToken);
        var isActiveProduction = activeProdEnvId == environmentId;

        if (enforceHotfixGuard && isActiveProduction)
        {
            var isAdminOrManager = currentUserContext.IsAdmin ||
                string.Equals(currentUserContext.RoleCode, RoleCode.Admin, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(currentUserContext.RoleCode, RoleCode.Manager, StringComparison.OrdinalIgnoreCase);

            if (!isAdminOrManager)
            {
                return Result.Failure<(ProjectInfoDto, EnvironmentInfoDto, ContainerInfoDto, bool)>(
                    Error.Forbidden("Catalog.LiveHotfixForbidden", "Modifying Active Production content is strictly restricted to Admins and Managers."));
            }

            if (string.IsNullOrWhiteSpace(mandatoryReason))
            {
                return Result.Failure<(ProjectInfoDto, EnvironmentInfoDto, ContainerInfoDto, bool)>(
                    Error.Validation("Catalog.MandatoryReasonRequired", "A mandatory hotfix reason is required when modifying the Active Production environment."));
            }
        }

        return Result.Success((project, environment, container, isActiveProduction));
    }

    public async Task EvictScopeCacheAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken)
    {
        await hybridCache.RemoveByTagAsync($"project:{projectId:N}:prod", cancellationToken);
        await hybridCache.RemoveByTagAsync($"env:{environmentId:N}", cancellationToken);
        await hybridCache.RemoveByTagAsync($"container:{containerId:N}", cancellationToken);
    }

    public static string SanitizeRichHtml(string html) =>
        RichHtmlSanitizer.Sanitize(html ?? string.Empty);

    public DateTimeOffset UtcNow => timeProvider.GetUtcNow();

    private static HtmlSanitizer CreateRichHtmlSanitizer()
    {
        var sanitizer = new HtmlSanitizer();
        sanitizer.AllowedTags.Clear();
        foreach (var tag in new[] { "p", "br", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "a", "code", "pre", "span", "blockquote" })
        {
            sanitizer.AllowedTags.Add(tag);
        }

        sanitizer.AllowedAttributes.Clear();
        foreach (var attr in new[] { "href", "target", "rel", "class" })
        {
            sanitizer.AllowedAttributes.Add(attr);
        }

        sanitizer.AllowedSchemes.Clear();
        sanitizer.AllowedSchemes.Add("https");
        sanitizer.AllowedSchemes.Add("http");
        sanitizer.AllowedSchemes.Add("mailto");
        return sanitizer;
    }
}
