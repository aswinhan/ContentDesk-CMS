namespace Modules.Common.API.Middleware;

public sealed class UserSecurityContextMiddleware(RequestDelegate next)
{
    public const string SnapshotItemKey = "__ContentDesk_UserSecuritySnapshot";
    public const string SnapshotBlockedKey = "__ContentDesk_UserSecurityBlocked";

    public async Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        if (context.User.Identity?.IsAuthenticated == true)
        {
            var resolver = context.RequestServices.GetService<IUserSecurityContextResolver>();
            var rawUserId = context.User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? context.User.FindFirstValue("sub");

            if (resolver is not null && Guid.TryParse(rawUserId, out var userId))
            {
                var snapshot = await resolver.ResolveAsync(userId, context.RequestAborted);
                if (snapshot is null)
                {
                    context.Items[SnapshotBlockedKey] = true;
                }
                else
                {
                    context.Items[SnapshotItemKey] = snapshot;
                }
            }
        }

        await next(context);
    }
}