using Modules.Common.API.Results;

namespace Modules.Common.API.Security;

public static class EndpointAuthorizationGuard
{
    public static IResult? EnsurePermissionAndScope(
        ICurrentUserContext currentUserContext,
        string permissionKey,
        Guid? projectId = null,
        Guid? environmentId = null)
    {
        ArgumentNullException.ThrowIfNull(currentUserContext);
        ArgumentException.ThrowIfNullOrWhiteSpace(permissionKey);

        if (!currentUserContext.IsAuthenticated)
        {
            return CustomResults.Problem(
                Error.Unauthorized("Auth.Unauthorized", "Authentication is required to perform this action."));
        }

        if (!currentUserContext.HasPermission(permissionKey))
        {
            return CustomResults.Problem(
                Error.Forbidden("Auth.Forbidden", $"Missing required permission '{permissionKey}'."));
        }

        if ((projectId.HasValue || environmentId.HasValue) &&
            !currentUserContext.HasScopeAccess(projectId, environmentId))
        {
            return CustomResults.Problem(
                Error.Forbidden(
                    "Auth.ScopeForbidden",
                    "You do not have access to the requested project or environment scope."));
        }

        return null;
    }

    public static IResult? EnsureAdmin(
        ICurrentUserContext currentUserContext,
        string errorCode = "SysOps.AdminOnly",
        string errorMessage = "This action is restricted to Administrators.")
    {
        ArgumentNullException.ThrowIfNull(currentUserContext);

        if (!currentUserContext.IsAuthenticated)
        {
            return CustomResults.Problem(
                Error.Unauthorized("Auth.Unauthorized", "Authentication is required to perform this action."));
        }

        if (!currentUserContext.IsAdmin)
        {
            return CustomResults.Problem(Error.Forbidden(errorCode, errorMessage));
        }

        return null;
    }
}
