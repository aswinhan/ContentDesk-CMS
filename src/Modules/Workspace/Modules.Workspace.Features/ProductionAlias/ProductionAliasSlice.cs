namespace Modules.Workspace.Features.ProductionAlias;

[RequirePermission(PermissionKey.EnvSwitchProd)]
public sealed record GetProductionPreflightQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId) : IQuery<PreFlightReadinessDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

public sealed record ProductionAliasSwitchRequest(
    Guid? TargetEnvironmentId,
    string? MandatoryReason,
    string? Reason)
{
    public string EffectiveReason => !string.IsNullOrWhiteSpace(MandatoryReason) ? MandatoryReason : Reason ?? string.Empty;
}

[RequirePermission(PermissionKey.EnvSwitchProd)]
public sealed record SwitchProductionAliasCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    string MandatoryReason) : ICommand<EnvironmentDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.EnvRollbackProd)]
public sealed record RollbackProductionAliasCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    string MandatoryReason) : ICommand<EnvironmentDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

public sealed class SwitchProductionAliasValidator : AbstractValidator<SwitchProductionAliasCommand>
{
    public SwitchProductionAliasValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();
        RuleFor(command => command.TargetEnvironmentId).NotEmpty();
        RuleFor(command => command.MandatoryReason)
            .NotEmpty().WithMessage("A mandatory release reason is required.")
            .MinimumLength(6).WithMessage("Mandatory reason must be at least 6 characters.")
            .MaximumLength(500);
    }
}

public sealed class RollbackProductionAliasValidator : AbstractValidator<RollbackProductionAliasCommand>
{
    public RollbackProductionAliasValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();
        RuleFor(command => command.TargetEnvironmentId).NotEmpty();
        RuleFor(command => command.MandatoryReason)
            .NotEmpty().WithMessage("A mandatory rollback reason is required.")
            .MinimumLength(6).WithMessage("Mandatory reason must be at least 6 characters.")
            .MaximumLength(500);
    }
}

internal sealed class GetProductionPreflightHandler(IWorkspaceService service)
    : IQueryHandler<GetProductionPreflightQuery, PreFlightReadinessDto>
{
    public Task<Result<PreFlightReadinessDto>> Handle(
        GetProductionPreflightQuery query,
        CancellationToken cancellationToken) =>
        service.GetProductionPreflightAsync(query.TargetProjectId, query.TargetEnvironmentId, cancellationToken);
}

internal sealed class SwitchProductionAliasHandler(IWorkspaceService service)
    : ICommandHandler<SwitchProductionAliasCommand, EnvironmentDto>
{
    public Task<Result<EnvironmentDto>> Handle(
        SwitchProductionAliasCommand command,
        CancellationToken cancellationToken) =>
        service.SwitchProductionAliasAsync(
            command.TargetProjectId,
            command.TargetEnvironmentId,
            command.MandatoryReason,
            isRollback: false,
            cancellationToken);
}

internal sealed class RollbackProductionAliasHandler(IWorkspaceService service)
    : ICommandHandler<RollbackProductionAliasCommand, EnvironmentDto>
{
    public Task<Result<EnvironmentDto>> Handle(
        RollbackProductionAliasCommand command,
        CancellationToken cancellationToken) =>
        service.SwitchProductionAliasAsync(
            command.TargetProjectId,
            command.TargetEnvironmentId,
            command.MandatoryReason,
            isRollback: true,
            cancellationToken);
}

internal sealed class ProductionAliasEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/projects/{projectId:guid}/production-alias/preflight", async (
            Guid projectId,
            Guid targetEnvironmentId,
            ISender sender,
            CancellationToken ct) =>
            (await sender.Send(new GetProductionPreflightQuery(projectId, targetEnvironmentId), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        app.MapPost("/projects/{projectId:guid}/production-alias/switch", async (
            Guid projectId,
            ProductionAliasSwitchRequest request,
            ISender sender,
            CancellationToken ct) =>
            (await sender.Send(
                new SwitchProductionAliasCommand(projectId, request.TargetEnvironmentId ?? Guid.Empty, request.EffectiveReason), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        app.MapPost("/projects/{projectId:guid}/production-alias/rollback", async (
            Guid projectId,
            ProductionAliasSwitchRequest request,
            ISender sender,
            CancellationToken ct) =>
            (await sender.Send(
                new RollbackProductionAliasCommand(projectId, request.TargetEnvironmentId ?? Guid.Empty, request.EffectiveReason), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        app.MapPost("/projects/{projectId:guid}/environments/{envId:guid}/activate-prod", async (
            Guid projectId,
            Guid envId,
            ProductionAliasSwitchRequest request,
            ISender sender,
            CancellationToken ct) =>
            (await sender.Send(
                new SwitchProductionAliasCommand(projectId, envId, request.EffectiveReason), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");
    }
}