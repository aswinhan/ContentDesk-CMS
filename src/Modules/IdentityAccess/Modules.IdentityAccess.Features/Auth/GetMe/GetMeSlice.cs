namespace Modules.IdentityAccess.Features.Auth.GetMe;

public sealed record GetMeQuery : IQuery<AuthUserDto>;

internal sealed class GetMeHandler(
    ICurrentUserContext currentUserContext,
    IIdentityAuthService authService)
    : IQueryHandler<GetMeQuery, AuthUserDto>
{
    public Task<Result<AuthUserDto>> Handle(
        GetMeQuery query,
        CancellationToken cancellationToken)
    {
        if (!currentUserContext.IsAuthenticated || !currentUserContext.UserId.HasValue)
        {
            return Task.FromResult(Result.Failure<AuthUserDto>(
                Error.Unauthorized("Auth.Unauthorized", "Authentication is required.")));
        }

        return authService.GetMeAsync(currentUserContext.UserId.Value, cancellationToken);
    }
}

internal sealed class GetMeEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/auth/me", async (
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(new GetMeQuery(), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("IdentityAccess");
    }
}