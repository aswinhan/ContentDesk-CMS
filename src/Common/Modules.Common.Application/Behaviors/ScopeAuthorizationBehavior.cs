namespace Modules.Common.Application.Behaviors;

public sealed class ScopeAuthorizationBehavior<TRequest, TResponse>(
    ICurrentUserContext currentUserContext)
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : IRequest<TResponse>
{
    public Task<Result<TResponse>> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> nextHandler,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(nextHandler);

        var requiredPermissions = typeof(TRequest)
            .GetCustomAttributes<RequirePermissionAttribute>(inherit: true)
            .ToArray();

        if (requiredPermissions.Length > 0)
        {
            if (!currentUserContext.IsAuthenticated)
            {
                return Task.FromResult(Result.Failure<TResponse>(
                    Error.Unauthorized("Auth.Unauthorized", "Authentication is required to perform this action.")));
            }

            foreach (var permission in requiredPermissions)
            {
                if (!currentUserContext.HasPermission(permission.PermissionKey))
                {
                    return Task.FromResult(Result.Failure<TResponse>(
                        Error.Forbidden(
                            "Auth.Forbidden",
                            $"Missing required permission '{permission.PermissionKey}'.")));
                }
            }
        }

        if (request is IScopedRequest scopedRequest &&
            !currentUserContext.HasScopeAccess(scopedRequest.ProjectId, scopedRequest.EnvironmentId))
        {
            return Task.FromResult(Result.Failure<TResponse>(
                Error.Forbidden(
                    "Auth.ScopeForbidden",
                    "You do not have access to the requested project or environment scope.")));
        }

        return nextHandler();
    }
}
