namespace Modules.Workspace.Features.Environments;

[RequirePermission(PermissionKey.EnvRead)]
public sealed record GetProjectEnvironmentsQuery(Guid TargetProjectId)
    : IQuery<IReadOnlyList<EnvironmentDto>>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => null;
}

[RequirePermission(PermissionKey.EnvRead)]
public sealed record CheckEnvironmentNameQuery(Guid TargetProjectId, string Name)
    : IQuery<CheckEnvironmentNameDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => null;
}

public sealed record CreateOrCloneEnvironmentRequest(
    string? NewName,
    string? Name,
    bool? CopyContent,
    Guid? SourceEnvironmentId,
    Guid? SourceEnvId,
    string? Notes)
{
    public string EffectiveName => !string.IsNullOrWhiteSpace(NewName) ? NewName : Name ?? string.Empty;
    public Guid? EffectiveSourceEnvironmentId => SourceEnvironmentId ?? SourceEnvId;
}

[RequirePermission(PermissionKey.EnvClone)]
public sealed record CreateOrCloneEnvironmentCommand(
    Guid TargetProjectId,
    string Name,
    bool CopyContent,
    Guid? SourceEnvironmentId,
    string? Notes) : ICommand<CreateEnvironmentResultDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => null;
}

public sealed class CreateOrCloneEnvironmentValidator : AbstractValidator<CreateOrCloneEnvironmentCommand>
{
    public CreateOrCloneEnvironmentValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();

        RuleFor(command => command.Name)
            .NotEmpty().WithMessage("Environment name is required.")
            .MinimumLength(2).WithMessage("Environment name must be at least 2 characters.")
            .MaximumLength(32).WithMessage("Environment name must be 32 characters or fewer.")
            .Matches("^[a-zA-Z0-9-]+$").WithMessage("Use letters, numbers, and hyphens only.");

        RuleFor(command => command.Notes).MaximumLength(240);

        When(command => command.CopyContent, () =>
        {
            RuleFor(command => command.SourceEnvironmentId)
                .NotNull().WithMessage("Source environment is required when copying content.")
                .NotEqual(Guid.Empty).WithMessage("Source environment cannot be empty.");
        });

        When(command => !command.CopyContent, () =>
        {
            RuleFor(command => command.SourceEnvironmentId)
                .Null().WithMessage("Empty environment creation must not specify a source environment.");
        });
    }
}

internal sealed class GetProjectEnvironmentsHandler(IWorkspaceService service)
    : IQueryHandler<GetProjectEnvironmentsQuery, IReadOnlyList<EnvironmentDto>>
{
    public Task<Result<IReadOnlyList<EnvironmentDto>>> Handle(GetProjectEnvironmentsQuery query, CancellationToken ct) =>
        service.GetProjectEnvironmentsAsync(query.TargetProjectId, ct);
}

internal sealed class CheckEnvironmentNameHandler(IWorkspaceService service)
    : IQueryHandler<CheckEnvironmentNameQuery, CheckEnvironmentNameDto>
{
    public async Task<Result<CheckEnvironmentNameDto>> Handle(CheckEnvironmentNameQuery query, CancellationToken ct) =>
        Result.Success(await service.CheckEnvironmentNameAsync(query.TargetProjectId, query.Name, ct));
}

internal sealed class CreateOrCloneEnvironmentHandler(IWorkspaceService service)
    : ICommandHandler<CreateOrCloneEnvironmentCommand, CreateEnvironmentResultDto>
{
    public Task<Result<CreateEnvironmentResultDto>> Handle(CreateOrCloneEnvironmentCommand command, CancellationToken ct) =>
        service.CreateOrCloneEnvironmentAsync(
            command.TargetProjectId, command.Name, command.CopyContent, command.SourceEnvironmentId, command.Notes, ct);
}