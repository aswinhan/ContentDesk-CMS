namespace Modules.IdentityAccess.Features.Auth.Logout;

public sealed record LogoutCommand(string? RawRefreshToken) : ICommand<bool>;

internal sealed class LogoutHandler(IIdentityAuthService authService)
    : ICommandHandler<LogoutCommand, bool>
{
    public async Task<Result<bool>> Handle(
        LogoutCommand command,
        CancellationToken cancellationToken)
    {
        await authService.LogoutAsync(command.RawRefreshToken, cancellationToken);
        return Result.Success(true);
    }
}

internal sealed class LogoutEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("/auth/logout", async (
            HttpContext httpContext,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            httpContext.Request.Cookies.TryGetValue(RefreshCookieHelper.CookieName, out var rawRefreshToken);
            await sender.Send(new LogoutCommand(rawRefreshToken), cancellationToken);
            RefreshCookieHelper.ClearRefreshCookie(httpContext);
            return Results.NoContent();
        })
        .AllowAnonymous()
        .WithTags("IdentityAccess");
    }
}