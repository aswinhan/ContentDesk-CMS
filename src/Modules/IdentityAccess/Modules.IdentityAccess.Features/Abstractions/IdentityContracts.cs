namespace Modules.IdentityAccess.Features.Abstractions;

public sealed record UserScopeDto(
    string ProjectId,
    IReadOnlyList<string> EnvironmentIds);

public sealed record AuthUserDto(
    string Id,
    string Email,
    string Name,
    string Initials,
    string RoleId,
    string RoleName,
    bool MustChangePassword,
    IReadOnlyList<string> Permissions,
    IReadOnlyList<UserScopeDto> Scopes);

public sealed record AuthResponseDto(
    string AccessToken,
    AuthUserDto User);

public sealed record RefreshTokenResponseDto(
    string AccessToken);

public sealed record AuthSessionOutcome(
    AuthResponseDto Response,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAtUtc);

public sealed record RefreshSessionOutcome(
    RefreshTokenResponseDto Response,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAtUtc);

public sealed record AllowedDomainDto(
    string Id,
    string Domain,
    string Description,
    bool IsDefault,
    bool Active,
    string AddedAt);

public sealed record RbacRoleDto(
    string Id,
    string Name,
    string Description,
    int UserCount,
    string Tone,
    IReadOnlyList<string> GrantedKeys);

public sealed record RbacMatrixDto(
    int TotalInternalAccounts,
    int PendingPromotionCount,
    int TotalPermissionsCount,
    IReadOnlyList<RbacRoleDto> Roles);

public sealed record ToggleRolePermissionResultDto(
    RbacRoleDto Role,
    string AuditHash);

public sealed record UserScopeEntryDto(
    string ProjectId,
    IReadOnlyList<string> EnvironmentIds,
    string? ContainerSelection = null,
    string? LocaleSelection = null);

public sealed record RbacUserDto(
    string Id,
    string Name,
    string Email,
    string Initials,
    string RoleId,
    string RoleName,
    string Status,
    bool IsNewSelfSignup,
    bool MustChangePassword,
    bool RestrictAuditAccess,
    bool BlockSoftDeleteOverride,
    IReadOnlyList<UserScopeEntryDto> Scopes);

public sealed record RoleSummaryDto(string Id, string Name);

public sealed record RbacUsersListDto(
    IReadOnlyList<RbacUserDto> Users,
    IReadOnlyList<RoleSummaryDto> Roles);

public sealed record UpdateUserScopeResultDto(
    RbacUserDto User,
    string AuditHash);

public sealed record TempPasswordResultDto(
    string TempPassword,
    string AuditHash);

public sealed record CreateRbacUserResultDto(
    RbacUserDto User,
    string TempPassword,
    string AuditHash);