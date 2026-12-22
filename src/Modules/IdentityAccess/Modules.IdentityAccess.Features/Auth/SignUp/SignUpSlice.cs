namespace Modules.IdentityAccess.Features.Auth.SignUp;

public sealed record SignUpRequest(
    string FullName,
    string Email,
    string Password);

public sealed record SignUpCommand(
    string FullName,
    string Email,
    string Password) : ICommand<AuthSessionOutcome>;

public sealed class SignUpValidator : AbstractValidator<SignUpCommand>
{
    public SignUpValidator()
    {
        RuleFor(command => command.FullName)
            .NotEmpty().WithMessage("Full name is required.")
            .MinimumLength(2).WithMessage("Full name must be at least 2 characters.")
            .MaximumLength(160);

        RuleFor(command => command.Email)
            .NotEmpty().WithMessage("Company email is required.")
            .EmailAddress().WithMessage("Enter a valid corporate email address.")
            .MaximumLength(256);

        RuleFor(command => command.Password)
            .MustMeetCorporatePasswordPolicy();
    }
}

internal sealed class SignUpHandler(IIdentityAuthService authService)
    : ICommandHandler<SignUpCommand, AuthSessionOutcome>
{
    public Task<Result<AuthSessionOutcome>> Handle(
        SignUpCommand command,
        CancellationToken cancellationToken) =>
        authService.SignUpAsync(command.FullName, command.Email, command.Password, cancellationToken);
}

internal sealed class SignUpEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("/auth/signup", async (
            SignUpRequest request,
            HttpContext httpContext,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(
                new SignUpCommand(request.FullName, request.Email, request.Password),
                cancellationToken);

            return result.Match(
                outcome =>
                {
                    RefreshCookieHelper.AppendRefreshCookie(
                        httpContext,
                        outcome.RefreshToken,
                        outcome.RefreshTokenExpiresAtUtc);
                    return Results.Created("/api/v1/auth/me", outcome.Response);
                },
                CustomResults.Problem);
        })
        .AllowAnonymous()
        .RequireRateLimiting(RateLimitPolicyNames.AuthPolicy)
        .WithTags("IdentityAccess");
    }
}