namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class DeliveryEndpointService(
    IWorkspacePublicApi workspacePublicApi,
    IContentCatalogReadApi catalogReadApi,
    ApiTokenAuthService tokenAuthService,
    TokenHitCounterService hitCounterService,
    ICurrentUserContext currentUserContext,
    HybridCache hybridCache,
    TimeProvider timeProvider) : IDeliveryEndpointService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    internal sealed record CachedContainerDeliverySnapshot(
        IReadOnlyList<CatalogStaticTextReadItemDto> StaticTexts,
        IReadOnlyList<CatalogSvgReadItemDto> Svgs);

    public async Task<Result<DeliveryHttpPayloadResult>> GetContainerDeliveryAsync(
        string projectSlug,
        string envOrAlias,
        string containerSlug,
        string? locale,
        string? format,
        string? include,
        string? ifNoneMatchHeader,
        string? rawAuthorizationHeader,
        CancellationToken cancellationToken = default)
    {
        var project = await workspacePublicApi.GetProjectBySlugAsync(projectSlug, cancellationToken);
        if (project is null)
        {
            return Result.Failure<DeliveryHttpPayloadResult>(Error.NotFound("Delivery.ProjectNotFound", $"Project '{projectSlug}' was not found."));
        }

        var isAlias = string.Equals(envOrAlias, "production", StringComparison.OrdinalIgnoreCase);
        EnvironmentInfoDto? resolvedEnv;
        if (isAlias)
        {
            var prodEnvId = await workspacePublicApi.ResolveActiveProductionEnvironmentIdAsync(project.Id, cancellationToken);
            resolvedEnv = prodEnvId.HasValue
                ? await workspacePublicApi.GetEnvironmentByIdAsync(prodEnvId.Value, cancellationToken)
                : null;
        }
        else
        {
            var envs = await workspacePublicApi.GetEnvironmentsByProjectAsync(project.Id, cancellationToken);
            resolvedEnv = envs.FirstOrDefault(e => string.Equals(e.Name, envOrAlias.Trim(), StringComparison.OrdinalIgnoreCase));
        }

        if (resolvedEnv is null)
        {
            return Result.Failure<DeliveryHttpPayloadResult>(Error.NotFound("Delivery.EnvironmentNotFound", $"Environment '{envOrAlias}' was not found."));
        }

        var authError = await AuthorizeDeliveryRequestAsync(rawAuthorizationHeader, project.Id, resolvedEnv, isAlias, cancellationToken);
        if (authError is not null)
        {
            return Result.Failure<DeliveryHttpPayloadResult>(authError);
        }

        var container = await workspacePublicApi.GetContainerBySlugAsync(resolvedEnv.Id, containerSlug, cancellationToken);
        if (container is null)
        {
            return Result.Failure<DeliveryHttpPayloadResult>(Error.NotFound("Delivery.ContainerNotFound", $"Container '{containerSlug}' was not found."));
        }

        var snapshot = await GetCachedSnapshotAsync(project.Id, resolvedEnv.Id, container.Id, cancellationToken);
        var supportedLocales = await workspacePublicApi.GetActiveSupportedLocalesAsync(cancellationToken);

        var requestedLocale = string.IsNullOrWhiteSpace(locale) ? "en-US" : locale.Trim();
        var normalizedFormat = string.Equals(format, "flat", StringComparison.OrdinalIgnoreCase) ? "flat" : "detailed";
        var normalizedInclude = (include ?? "all").Trim().ToLowerInvariant() switch
        {
            "statictext" => "statictext",
            "svgs" => "svgs",
            _ => "all"
        };

        var jsonBody = BuildDeliveryJson(
            project, resolvedEnv, isAlias, container, snapshot, supportedLocales,
            requestedLocale, normalizedFormat, normalizedInclude);

        var hashHex = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(jsonBody)));
        var etag = $"W/\"{project.Slug}-{resolvedEnv.Name}-{hashHex[..12]}\"";

        if (MatchesIfNoneMatch(ifNoneMatchHeader, etag))
        {
            return Result.Success(new DeliveryHttpPayloadResult(StatusCodes.Status304NotModified, etag, null));
        }

        return Result.Success(new DeliveryHttpPayloadResult(StatusCodes.Status200OK, etag, jsonBody));
    }

    private Task<CachedContainerDeliverySnapshot> GetCachedSnapshotAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken) =>
        hybridCache.GetOrCreateAsync(
            $"delivery:snapshot:{projectId:N}:{environmentId:N}:{containerId:N}",
            async cancel =>
            {
                var staticTexts = await catalogReadApi.GetContainerStaticTextForDeliveryAsync(projectId, environmentId, containerId, cancel);
                var svgs = await catalogReadApi.GetContainerSvgsForDeliveryAsync(projectId, environmentId, containerId, cancel);
                return new CachedContainerDeliverySnapshot(staticTexts, svgs);
            },
            tags: [$"env:{environmentId:N}", $"container:{containerId:N}", $"project:{projectId:N}:prod"],
            cancellationToken: cancellationToken).AsTask();
}
