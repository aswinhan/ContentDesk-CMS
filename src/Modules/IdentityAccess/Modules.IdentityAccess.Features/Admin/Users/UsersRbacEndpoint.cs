namespace Modules.IdentityAccess.Features.Admin.Users;

internal sealed class UsersRbacEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        static async Task<IResult> GetUsersAsync(
            ISender sender,
            CancellationToken cancellationToken)
        {
            var result = await sender.Send(new GetRbacUsersQuery(), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        }

        static async Task<IResult> CreateUserAsync(
            CreateRbacUserRequest request,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var result = await sender.Send(
                new CreateRbacUserCommand(
                    request.Name,
                    request.Email,
                    request.RoleId,
                    request.Scopes ?? []),
                cancellationToken);
            return result.Match(
                created => Results.Created($"/api/v1/admin/users/{created.User.Id}", created),
                CustomResults.Problem);
        }

        static async Task<IResult> UpdateUserScopeAsync(
            Guid userId,
            UpdateUserScopeRequest request,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var result = await sender.Send(
                new UpdateUserScopeCommand(
                    userId,
                    request.RoleId,
                    request.Status,
                    request.RestrictAuditAccess,
                    request.BlockSoftDeleteOverride,
                    request.Scopes),
                cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        }

        static async Task<IResult> ResetPasswordAsync(
            Guid userId,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var result = await sender.Send(new ResetUserPasswordCommand(userId), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        }

        app.MapGet("/admin/users", GetUsersAsync).RequireAuthorization().WithTags("IdentityAccessAdmin");
        app.MapGet("/admin/rbac/users", GetUsersAsync).RequireAuthorization().WithTags("IdentityAccessAdmin");

        app.MapPost("/admin/users", CreateUserAsync).RequireAuthorization().WithTags("IdentityAccessAdmin");
        app.MapPost("/admin/rbac/users", CreateUserAsync).RequireAuthorization().WithTags("IdentityAccessAdmin");

        app.MapPut("/admin/users/{userId:guid}/scope", UpdateUserScopeAsync).RequireAuthorization().WithTags("IdentityAccessAdmin");
        app.MapPut("/admin/rbac/users/{userId:guid}", UpdateUserScopeAsync).RequireAuthorization().WithTags("IdentityAccessAdmin");

        app.MapPost("/admin/users/{userId:guid}/reset-password", ResetPasswordAsync).RequireAuthorization().WithTags("IdentityAccessAdmin");
        app.MapPost("/admin/rbac/users/{userId:guid}/temp-password", ResetPasswordAsync).RequireAuthorization().WithTags("IdentityAccessAdmin");

        app.MapPatch("/admin/users/{userId:guid}/status", async (
            Guid userId,
            UpdateUserStatusRequest request,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(new UpdateUserStatusCommand(userId, request.Status), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("IdentityAccessAdmin");
    }
}