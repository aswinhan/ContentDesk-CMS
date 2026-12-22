namespace Modules.Workspace.Features.Abstractions;

public interface IWorkspaceService
{
    Task<IReadOnlyList<ProjectDto>> GetScopedProjectsAsync(CancellationToken cancellationToken = default);
    Task<CheckNameDto> CheckProjectNameAsync(string name, CancellationToken cancellationToken = default);
    Task<Result<ProjectDto>> CreateProjectAsync(string name, string description, int localeCount, CancellationToken cancellationToken = default);
    Task<Result<DuplicateProjectResultDto>> DuplicateProjectAsync(Guid sourceProjectId, string name, string description, bool includeEnvironments, CancellationToken cancellationToken = default);
    Task<DashboardSummaryDto> GetDashboardSummaryAsync(CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<EnvironmentDto>>> GetProjectEnvironmentsAsync(Guid projectId, CancellationToken cancellationToken = default);
    Task<CheckEnvironmentNameDto> CheckEnvironmentNameAsync(Guid projectId, string name, CancellationToken cancellationToken = default);
    Task<Result<CreateEnvironmentResultDto>> CreateOrCloneEnvironmentAsync(
        Guid projectId,
        string name,
        bool copyContent,
        Guid? sourceEnvironmentId,
        string? notes,
        CancellationToken cancellationToken = default);

    Task<Result<PreFlightReadinessDto>> GetProductionPreflightAsync(
        Guid projectId,
        Guid targetEnvironmentId,
        CancellationToken cancellationToken = default);

    Task<Result<EnvironmentDto>> SwitchProductionAliasAsync(
        Guid projectId,
        Guid targetEnvironmentId,
        string mandatoryReason,
        bool isRollback,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<ContainerDto>>> GetEnvironmentContainersAsync(
        Guid projectId,
        Guid environmentId,
        CancellationToken cancellationToken = default);
    Task<CheckNameDto> CheckContainerNameAsync(Guid environmentId, string name, CancellationToken cancellationToken = default);
    Task<Result<ContainerDto>> CreateContainerAsync(
        Guid projectId,
        Guid environmentId,
        string name,
        string description,
        CancellationToken cancellationToken = default);
    Task<Result<DuplicateContainerResultDto>> DuplicateContainerAsync(
        Guid projectId,
        Guid environmentId,
        Guid sourceContainerId,
        string name,
        string description,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<SupportedLocaleDto>> GetLocalesAsync(CancellationToken cancellationToken = default);
    Task<Result<IReadOnlyList<SupportedLocaleDto>>> ReplaceLocalesAsync(IReadOnlyList<SupportedLocaleInputDto> locales, CancellationToken cancellationToken = default);
    Task<Result<SupportedLocaleDto>> AddLocaleAsync(string code, string name, IReadOnlyList<string> fallbackChain, CancellationToken cancellationToken = default);
    Task<Result<SupportedLocaleDto>> UpdateLocaleAsync(string code, bool? isActive, IReadOnlyList<string>? fallbackChain, CancellationToken cancellationToken = default);
}