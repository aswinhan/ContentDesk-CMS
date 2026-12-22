namespace Modules.Workspace.PublicApi;

public sealed record ProjectInfoDto(
    Guid Id,
    string Name,
    string Slug,
    Guid? ActiveProductionEnvironmentId,
    int LocaleCount);

public sealed record EnvironmentInfoDto(
    Guid Id,
    Guid ProjectId,
    string Name,
    string EnvironmentKind,
    bool IsActiveProduction);

public sealed record ContainerInfoDto(
    Guid Id,
    Guid ProjectId,
    Guid EnvironmentId,
    string Name,
    string Slug,
    string Description = "");

public sealed record SupportedLocaleInfoDto(
    string LocaleCode,
    string DisplayName,
    bool IsMandatoryBase,
    string? FallbackLocaleCode,
    IReadOnlyList<string> FallbackChain,
    bool IsActive);

public interface IWorkspacePublicApi
{
    Task<ProjectInfoDto?> GetProjectByIdAsync(Guid projectId, CancellationToken cancellationToken = default);
    Task<ProjectInfoDto?> GetProjectBySlugAsync(string slug, CancellationToken cancellationToken = default);
    Task<EnvironmentInfoDto?> GetEnvironmentByIdAsync(Guid environmentId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<EnvironmentInfoDto>> GetEnvironmentsByProjectAsync(Guid projectId, CancellationToken cancellationToken = default);
    Task<ContainerInfoDto?> GetContainerByIdAsync(Guid containerId, CancellationToken cancellationToken = default);
    Task<ContainerInfoDto?> GetContainerBySlugAsync(Guid environmentId, string slug, CancellationToken cancellationToken = default);
    Task<Guid?> ResolveActiveProductionEnvironmentIdAsync(Guid projectId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SupportedLocaleInfoDto>> GetActiveSupportedLocalesAsync(CancellationToken cancellationToken = default);
}