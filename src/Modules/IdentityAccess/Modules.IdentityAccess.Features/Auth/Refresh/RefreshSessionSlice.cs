namespace Modules.IdentityAccess.Features.Auth.Refresh;

public sealed record RefreshSessionCommand(
    string? RawRefreshToken,
    string? OriginHeader,
    string? ExpectedOrigin) : ICommand<RefreshSessionOutcome>;

internal sealed class RefreshSessionHandler(IIdentityAuthService authService)
    : ICommandHandler<RefreshSessionCommand, RefreshSessionOutcome>
{
    public Task<Result<RefreshSessionOutcome>> Handle(
        RefreshSessionCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.RawRefreshToken))
        {
            return Task.FromResult(Result.Failure<RefreshSessionOutcome>(
                Error.Unauthorized("Auth.MissingRefreshToken", "Refresh session cookie is missing.")));
        }

        return authService.RefreshAsync(
            command.RawRefreshToken,
            command.OriginHeader,
            command.ExpectedOrigin,
            cancellationToken);
    }
}

internal sealed class RefreshSessionEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("/auth/refresh", async (
            HttpContext httpContext,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            httpContext.Request.Cookies.TryGetValue(RefreshCookieHelper.CookieName, out var rawRefreshToken);
            var originHeader = httpContext.Request.Headers.Origin.FirstOrDefault();
            var expectedOrigin = $"{httpContext.Request.Scheme}://{httpContext.Request.Host}";

            var result = await sender.Send(
                new RefreshSessionCommand(rawRefreshToken, originHeader, expectedOrigin),
                cancellationToken);

            return result.Match(
                outcome =>
                {
                    RefreshCookieHelper.AppendRefreshCookie(
                        httpContext,
                        outcome.RefreshToken,
                        outcome.RefreshTokenExpiresAtUtc);
                    return Results.Ok(outcome.Response);
                },
                error =>
                {
                    if (error.Type == ErrorType.Unauthorized)
                    {
                        RefreshCookieHelper.ClearRefreshCookie(httpContext);
                    }
                    return CustomResults.Problem(error);
                });
        })
        .AllowAnonymous()
        .WithTags("IdentityAccess");
    }
}