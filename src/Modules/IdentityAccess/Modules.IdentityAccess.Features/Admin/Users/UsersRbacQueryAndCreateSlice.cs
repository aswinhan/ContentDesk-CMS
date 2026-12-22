namespace Modules.IdentityAccess.Features.Admin.Users;

[RequirePermission(PermissionKey.AdminRbac)]
public sealed record GetRbacUsersQuery : IQuery<RbacUsersListDto>;

public sealed record CreateRbacUserRequest(
    string Name,
    string Email,
    string RoleId,
    IReadOnlyList<UserScopeEntryDto>? Scopes);

[RequirePermission(PermissionKey.AdminRbac)]
public sealed record CreateRbacUserCommand(
    string FullName,
    string Email,
    string RoleId,
    IReadOnlyList<UserScopeEntryDto> Scopes) : ICommand<CreateRbacUserResultDto>;

public sealed class CreateRbacUserValidator : AbstractValidator<CreateRbacUserCommand>
{
    public CreateRbacUserValidator()
    {
        RuleFor(command => command.FullName)
            .NotEmpty().WithMessage("Full name is required.")
            .MinimumLength(2).WithMessage("Full name must be at least 2 characters.")
            .MaximumLength(160);

        RuleFor(command => command.Email)
            .NotEmpty().WithMessage("Corporate email is required.")
            .EmailAddress().WithMessage("Enter a valid email address.")
            .MaximumLength(256);

        RuleFor(command => command.RoleId).NotEmpty();
    }
}

internal sealed class GetRbacUsersHandler(IRbacAdminService rbacService)
    : IQueryHandler<GetRbacUsersQuery, RbacUsersListDto>
{
    public async Task<Result<RbacUsersListDto>> Handle(
        GetRbacUsersQuery query,
        CancellationToken cancellationToken) =>
        Result.Success(await rbacService.GetUsersAsync(cancellationToken));
}

internal sealed class CreateRbacUserHandler(IRbacAdminService rbacService)
    : ICommandHandler<CreateRbacUserCommand, CreateRbacUserResultDto>
{
    public Task<Result<CreateRbacUserResultDto>> Handle(
        CreateRbacUserCommand command,
        CancellationToken cancellationToken) =>
        rbacService.CreateUserAsync(
            command.FullName,
            command.Email,
            command.RoleId,
            command.Scopes,
            cancellationToken);
}