namespace Modules.IdentityAccess.Features.Admin.Roles;

[RequirePermission(PermissionKey.AdminRbac)]
public sealed record GetRolesMatrixQuery : IQuery<RbacMatrixDto>;

public sealed record ToggleRolePermissionRequest(
    string PermissionKey,
    bool Enabled);

[RequirePermission(Modules.Common.Domain.Security.PermissionKey.AdminRbac)]
public sealed record ToggleRolePermissionCommand(
    string RoleId,
    string PermissionKey,
    bool Enabled) : ICommand<ToggleRolePermissionResultDto>;

public sealed class ToggleRolePermissionValidator : AbstractValidator<ToggleRolePermissionCommand>
{
    public ToggleRolePermissionValidator()
    {
        RuleFor(command => command.RoleId).NotEmpty();
        RuleFor(command => command.PermissionKey).NotEmpty();
    }
}

internal sealed class GetRolesMatrixHandler(IRbacAdminService rbacService)
    : IQueryHandler<GetRolesMatrixQuery, RbacMatrixDto>
{
    public async Task<Result<RbacMatrixDto>> Handle(
        GetRolesMatrixQuery query,
        CancellationToken cancellationToken) =>
        Result.Success(await rbacService.GetRoleMatrixAsync(cancellationToken));
}

internal sealed class ToggleRolePermissionHandler(IRbacAdminService rbacService)
    : ICommandHandler<ToggleRolePermissionCommand, ToggleRolePermissionResultDto>
{
    public Task<Result<ToggleRolePermissionResultDto>> Handle(
        ToggleRolePermissionCommand command,
        CancellationToken cancellationToken) =>
        rbacService.ToggleRolePermissionAsync(
            command.RoleId,
            command.PermissionKey,
            command.Enabled,
            cancellationToken);
}

internal sealed class RolesRbacEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        static async Task<IResult> GetMatrixAsync(
            ISender sender,
            CancellationToken cancellationToken)
        {
            var result = await sender.Send(new GetRolesMatrixQuery(), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        }

        static async Task<IResult> TogglePermissionAsync(
            string roleId,
            ToggleRolePermissionRequest request,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var result = await sender.Send(
                new ToggleRolePermissionCommand(roleId, request.PermissionKey, request.Enabled),
                cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        }

        app.MapGet("/admin/roles", GetMatrixAsync)
            .RequireAuthorization()
            .WithTags("IdentityAccessAdmin");

        app.MapGet("/admin/rbac/matrix", GetMatrixAsync)
            .RequireAuthorization()
            .WithTags("IdentityAccessAdmin");

        app.MapPatch("/admin/roles/{roleId}/permissions", TogglePermissionAsync)
            .RequireAuthorization()
            .WithTags("IdentityAccessAdmin");

        app.MapPatch("/admin/rbac/roles/{roleId}/permissions", TogglePermissionAsync)
            .RequireAuthorization()
            .WithTags("IdentityAccessAdmin");
    }
}