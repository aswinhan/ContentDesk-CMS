namespace Modules.IdentityAccess.Features.Admin.Users;

public sealed record UpdateUserScopeRequest(
    string? RoleId,
    string? Status,
    bool? RestrictAuditAccess,
    bool? BlockSoftDeleteOverride,
    IReadOnlyList<UserScopeEntryDto>? Scopes);

[RequirePermission(PermissionKey.AdminRbac)]
public sealed record UpdateUserScopeCommand(
    Guid UserId,
    string? RoleId,
    string? Status,
    bool? RestrictAuditAccess,
    bool? BlockSoftDeleteOverride,
    IReadOnlyList<UserScopeEntryDto>? Scopes) : ICommand<UpdateUserScopeResultDto>;

[RequirePermission(PermissionKey.AdminRbac)]
public sealed record ResetUserPasswordCommand(Guid UserId) : ICommand<TempPasswordResultDto>;

public sealed record UpdateUserStatusRequest(string Status);

[RequirePermission(PermissionKey.AdminRbac)]
public sealed record UpdateUserStatusCommand(
    Guid UserId,
    string Status) : ICommand<UpdateUserScopeResultDto>;

public sealed class UpdateUserScopeValidator : AbstractValidator<UpdateUserScopeCommand>
{
    public UpdateUserScopeValidator()
    {
        RuleFor(command => command.UserId).NotEmpty();
        RuleFor(command => command.Status)
            .Must(status => string.IsNullOrWhiteSpace(status) || Enum.TryParse<AccountStatus>(status, true, out _))
            .WithMessage("Status must be Active, Locked, or Deactivated.");
    }
}

public sealed class UpdateUserStatusValidator : AbstractValidator<UpdateUserStatusCommand>
{
    public UpdateUserStatusValidator()
    {
        RuleFor(command => command.UserId).NotEmpty();
        RuleFor(command => command.Status)
            .NotEmpty()
            .Must(status => Enum.TryParse<AccountStatus>(status, true, out _))
            .WithMessage("Status must be Active, Locked, or Deactivated.");
    }
}

internal sealed class UpdateUserScopeHandler(IRbacAdminService rbacService)
    : ICommandHandler<UpdateUserScopeCommand, UpdateUserScopeResultDto>
{
    public Task<Result<UpdateUserScopeResultDto>> Handle(
        UpdateUserScopeCommand command,
        CancellationToken cancellationToken) =>
        rbacService.UpdateUserScopeAsync(
            command.UserId,
            command.RoleId,
            command.Status,
            command.RestrictAuditAccess,
            command.BlockSoftDeleteOverride,
            command.Scopes,
            cancellationToken);
}

internal sealed class ResetUserPasswordHandler(IRbacAdminService rbacService)
    : ICommandHandler<ResetUserPasswordCommand, TempPasswordResultDto>
{
    public Task<Result<TempPasswordResultDto>> Handle(
        ResetUserPasswordCommand command,
        CancellationToken cancellationToken) =>
        rbacService.ResetPasswordAsync(command.UserId, cancellationToken);
}

internal sealed class UpdateUserStatusHandler(IRbacAdminService rbacService)
    : ICommandHandler<UpdateUserStatusCommand, UpdateUserScopeResultDto>
{
    public Task<Result<UpdateUserScopeResultDto>> Handle(
        UpdateUserStatusCommand command,
        CancellationToken cancellationToken) =>
        rbacService.UpdateUserStatusAsync(command.UserId, command.Status, cancellationToken);
}