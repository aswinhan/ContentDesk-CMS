namespace Modules.Workspace.Features.Projects;

[RequirePermission(PermissionKey.ProjectRead)]
public sealed record GetScopedProjectsQuery : IQuery<IReadOnlyList<ProjectDto>>;

[RequirePermission(PermissionKey.ProjectRead)]
public sealed record CheckProjectNameQuery(string Name) : IQuery<CheckNameDto>;

public sealed record CreateProjectRequest(string Name, string? Description, int LocaleCount = 12);

[RequirePermission(PermissionKey.ProjectCreate)]
public sealed record CreateProjectCommand(string Name, string Description, int LocaleCount) : ICommand<ProjectDto>;

public sealed record DuplicateProjectRequest(string? Name, string? Description, bool IncludeEnvironments = true);

[RequirePermission(PermissionKey.ProjectDuplicate)]
public sealed record DuplicateProjectCommand(
    Guid SourceProjectId,
    string Name,
    string Description,
    bool IncludeEnvironments) : ICommand<DuplicateProjectResultDto>, IScopedRequest
{
    public Guid? ProjectId => SourceProjectId;
    public Guid? EnvironmentId => null;
}

[RequirePermission(PermissionKey.ProjectRead)]
public sealed record GetDashboardSummaryQuery : IQuery<DashboardSummaryDto>;

public sealed class CreateProjectValidator : AbstractValidator<CreateProjectCommand>
{
    public CreateProjectValidator()
    {
        RuleFor(command => command.Name)
            .NotEmpty().WithMessage("Project name is required.")
            .MinimumLength(2).WithMessage("Project name must be at least 2 characters.")
            .MaximumLength(48).WithMessage("Project name must be 48 characters or fewer.")
            .Must(name => SlugHelper.NormalizeSlug(name).Length >= 2)
            .WithMessage("Project name must produce a valid slug.");

        RuleFor(command => command.Description).MaximumLength(300);
        RuleFor(command => command.LocaleCount).InclusiveBetween(1, 40);
    }
}

public sealed class DuplicateProjectValidator : AbstractValidator<DuplicateProjectCommand>
{
    public DuplicateProjectValidator()
    {
        RuleFor(command => command.SourceProjectId).NotEmpty();
        RuleFor(command => command.Name).NotEmpty().MinimumLength(2).MaximumLength(48);
    }
}

internal sealed class GetScopedProjectsHandler(IWorkspaceService service)
    : IQueryHandler<GetScopedProjectsQuery, IReadOnlyList<ProjectDto>>
{
    public async Task<Result<IReadOnlyList<ProjectDto>>> Handle(GetScopedProjectsQuery query, CancellationToken ct) =>
        Result.Success(await service.GetScopedProjectsAsync(ct));
}

internal sealed class CheckProjectNameHandler(IWorkspaceService service)
    : IQueryHandler<CheckProjectNameQuery, CheckNameDto>
{
    public async Task<Result<CheckNameDto>> Handle(CheckProjectNameQuery query, CancellationToken ct) =>
        Result.Success(await service.CheckProjectNameAsync(query.Name, ct));
}

internal sealed class CreateProjectHandler(IWorkspaceService service)
    : ICommandHandler<CreateProjectCommand, ProjectDto>
{
    public Task<Result<ProjectDto>> Handle(CreateProjectCommand command, CancellationToken ct) =>
        service.CreateProjectAsync(command.Name, command.Description, command.LocaleCount, ct);
}

internal sealed class DuplicateProjectHandler(IWorkspaceService service)
    : ICommandHandler<DuplicateProjectCommand, DuplicateProjectResultDto>
{
    public Task<Result<DuplicateProjectResultDto>> Handle(DuplicateProjectCommand command, CancellationToken ct) =>
        service.DuplicateProjectAsync(command.SourceProjectId, command.Name, command.Description, command.IncludeEnvironments, ct);
}

internal sealed class GetDashboardSummaryHandler(IWorkspaceService service)
    : IQueryHandler<GetDashboardSummaryQuery, DashboardSummaryDto>
{
    public async Task<Result<DashboardSummaryDto>> Handle(GetDashboardSummaryQuery query, CancellationToken ct) =>
        Result.Success(await service.GetDashboardSummaryAsync(ct));
}