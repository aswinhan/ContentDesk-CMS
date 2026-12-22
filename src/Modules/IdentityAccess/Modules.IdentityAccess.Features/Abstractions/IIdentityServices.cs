namespace Modules.IdentityAccess.Features.Abstractions;

public interface IIdentityAuthService
{
    Task<Result<AuthSessionOutcome>> SignInAsync(
        string email,
        string password,
        bool rememberMe,
        CancellationToken cancellationToken = default);

    Task<Result<AuthSessionOutcome>> SignUpAsync(
        string fullName,
        string email,
        string password,
        CancellationToken cancellationToken = default);

    Task<Result<RefreshSessionOutcome>> RefreshAsync(
        string rawRefreshToken,
        string? originHeader,
        string? expectedOrigin,
        CancellationToken cancellationToken = default);

    Task LogoutAsync(
        string? rawRefreshToken,
        CancellationToken cancellationToken = default);

    Task<Result<AuthUserDto>> GetMeAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<Result<AuthSessionOutcome>> ChangePasswordAsync(
        Guid userId,
        string currentPassword,
        string newPassword,
        CancellationToken cancellationToken = default);
}

public interface IAllowedDomainAdminService
{
    Task<IReadOnlyList<AllowedDomainDto>> GetAllAsync(CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<AllowedDomainDto>>> ReplaceDomainsAsync(
        IReadOnlyList<AllowedDomainInput> domains,
        CancellationToken cancellationToken = default);

    Task<Result<AllowedDomainDto>> AddDomainAsync(
        string domain,
        string? description,
        CancellationToken cancellationToken = default);

    Task<Result> DeleteDomainAsync(
        Guid domainId,
        CancellationToken cancellationToken = default);
}

public sealed record AllowedDomainInput(
    string Domain,
    string? Description,
    bool Active);

public interface IRbacAdminService
{
    Task<RbacMatrixDto> GetRoleMatrixAsync(CancellationToken cancellationToken = default);

    Task<Result<ToggleRolePermissionResultDto>> ToggleRolePermissionAsync(
        string roleIdOrCode,
        string permissionKey,
        bool enabled,
        CancellationToken cancellationToken = default);

    Task<RbacUsersListDto> GetUsersAsync(CancellationToken cancellationToken = default);

    Task<Result<CreateRbacUserResultDto>> CreateUserAsync(
        string fullName,
        string email,
        string roleIdOrCode,
        IReadOnlyList<UserScopeEntryDto> scopes,
        CancellationToken cancellationToken = default);

    Task<Result<UpdateUserScopeResultDto>> UpdateUserScopeAsync(
        Guid userId,
        string? roleIdOrCode,
        string? status,
        bool? restrictAuditAccess,
        bool? blockSoftDeleteOverride,
        IReadOnlyList<UserScopeEntryDto>? scopes,
        CancellationToken cancellationToken = default);

    Task<Result<TempPasswordResultDto>> ResetPasswordAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<Result<UpdateUserScopeResultDto>> UpdateUserStatusAsync(
        Guid userId,
        string status,
        CancellationToken cancellationToken = default);
}