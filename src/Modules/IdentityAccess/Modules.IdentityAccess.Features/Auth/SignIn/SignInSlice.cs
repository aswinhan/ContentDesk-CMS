namespace Modules.IdentityAccess.Features.Auth.SignIn;

public sealed record SignInRequest(
    string Email,
    string Password,
    bool RememberMe = true);

public sealed record SignInCommand(
    string Email,
    string Password,
    bool RememberMe) : ICommand<AuthSessionOutcome>;

public sealed class SignInValidator : AbstractValidator<SignInCommand>
{
    public SignInValidator()
    {
        RuleFor(command => command.Email)
            .NotEmpty().WithMessage("Company email is required.")
            .EmailAddress().WithMessage("Enter a valid corporate email address.");

        RuleFor(command => command.Password)
            .NotEmpty().WithMessage("Workspace password is required.");
    }
}

internal sealed class SignInHandler(IIdentityAuthService authService)
    : ICommandHandler<SignInCommand, AuthSessionOutcome>
{
    public Task<Result<AuthSessionOutcome>> Handle(
        SignInCommand command,
        CancellationToken cancellationToken) =>
        authService.SignInAsync(command.Email, command.Password, command.RememberMe, cancellationToken);
}

internal sealed class SignInEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        static async Task<IResult> ExecuteAsync(
            SignInRequest request,
            HttpContext httpContext,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var result = await sender.Send(
                new SignInCommand(request.Email, request.Password, request.RememberMe),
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
                CustomResults.Problem);
        }

        app.MapPost("/auth/signin", ExecuteAsync)
            .AllowAnonymous()
            .RequireRateLimiting(RateLimitPolicyNames.AuthPolicy)
            .WithTags("IdentityAccess");

        app.MapPost("/auth/login", ExecuteAsync)
            .AllowAnonymous()
            .RequireRateLimiting(RateLimitPolicyNames.AuthPolicy)
            .WithTags("IdentityAccess");
    }
}