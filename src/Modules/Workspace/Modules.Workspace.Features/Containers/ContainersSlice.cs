namespace Modules.Workspace.Features.Containers;

[RequirePermission(PermissionKey.ContainerRead)]
public sealed record GetEnvironmentContainersQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId) : IQuery<IReadOnlyList<ContainerDto>>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.ContainerRead)]
public sealed record CheckContainerNameQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    string Name) : IQuery<CheckNameDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

public sealed record CreateContainerRequest(string Name, string? Description);

[RequirePermission(PermissionKey.ContainerManage)]
public sealed record CreateContainerCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    string Name,
    string Description) : ICommand<ContainerDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

public sealed record DuplicateContainerRequest(string? Name, string? Description);

[RequirePermission(PermissionKey.ContainerManage)]
public sealed record DuplicateContainerCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid SourceContainerId,
    string Name,
    string Description) : ICommand<DuplicateContainerResultDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

public sealed class CreateContainerValidator : AbstractValidator<CreateContainerCommand>
{
    public CreateContainerValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();
        RuleFor(command => command.TargetEnvironmentId).NotEmpty();
        RuleFor(command => command.Name)
            .NotEmpty().MinimumLength(2).MaximumLength(48)
            .Must(name => SlugHelper.NormalizeSlug(name).Length >= 2)
            .WithMessage("Container name must produce a valid slug.");
        RuleFor(command => command.Description).MaximumLength(300);
    }
}

public sealed class DuplicateContainerValidator : AbstractValidator<DuplicateContainerCommand>
{
    public DuplicateContainerValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();
        RuleFor(command => command.TargetEnvironmentId).NotEmpty();
        RuleFor(command => command.SourceContainerId).NotEmpty();
        RuleFor(command => command.Name).NotEmpty().MinimumLength(2).MaximumLength(48);
    }
}

internal sealed class GetEnvironmentContainersHandler(IWorkspaceService service)
    : IQueryHandler<GetEnvironmentContainersQuery, IReadOnlyList<ContainerDto>>
{
    public Task<Result<IReadOnlyList<ContainerDto>>> Handle(GetEnvironmentContainersQuery query, CancellationToken ct) =>
        service.GetEnvironmentContainersAsync(query.TargetProjectId, query.TargetEnvironmentId, ct);
}

internal sealed class CheckContainerNameHandler(IWorkspaceService service)
    : IQueryHandler<CheckContainerNameQuery, CheckNameDto>
{
    public async Task<Result<CheckNameDto>> Handle(CheckContainerNameQuery query, CancellationToken ct) =>
        Result.Success(await service.CheckContainerNameAsync(query.TargetEnvironmentId, query.Name, ct));
}

internal sealed class CreateContainerHandler(IWorkspaceService service)
    : ICommandHandler<CreateContainerCommand, ContainerDto>
{
    public Task<Result<ContainerDto>> Handle(CreateContainerCommand command, CancellationToken ct) =>
        service.CreateContainerAsync(command.TargetProjectId, command.TargetEnvironmentId, command.Name, command.Description, ct);
}

internal sealed class DuplicateContainerHandler(IWorkspaceService service)
    : ICommandHandler<DuplicateContainerCommand, DuplicateContainerResultDto>
{
    public Task<Result<DuplicateContainerResultDto>> Handle(DuplicateContainerCommand command, CancellationToken ct) =>
        service.DuplicateContainerAsync(
            command.TargetProjectId, command.TargetEnvironmentId, command.SourceContainerId, command.Name, command.Description, ct);
}