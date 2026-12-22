namespace Modules.IdentityAccess.Features.Auth.ChangePassword;

public sealed record ChangePasswordRequest(
    string? CurrentTempPassword,
    string? CurrentPassword,
    string NewPassword)
{
    public string EffectiveCurrentPassword =>
        !string.IsNullOrEmpty(CurrentTempPassword)
            ? CurrentTempPassword
            : CurrentPassword ?? string.Empty;
}

public sealed record ChangePasswordCommand(
    string CurrentPassword,
    string NewPassword) : ICommand<AuthSessionOutcome>;

public sealed class ChangePasswordValidator : AbstractValidator<ChangePasswordCommand>
{
    public ChangePasswordValidator()
    {
        RuleFor(command => command.CurrentPassword)
            .NotEmpty().WithMessage("Current password is required.");

        RuleFor(command => command.NewPassword)
            .MustMeetCorporatePasswordPolicy();
    }
}

internal sealed class ChangePasswordHandler(
    ICurrentUserContext currentUserContext,
    IIdentityAuthService authService)
    : ICommandHandler<ChangePasswordCommand, AuthSessionOutcome>
{
    public Task<Result<AuthSessionOutcome>> Handle(
        ChangePasswordCommand command,
        CancellationToken cancellationToken)
    {
        if (!currentUserContext.IsAuthenticated || !currentUserContext.UserId.HasValue)
        {
            return Task.FromResult(Result.Failure<AuthSessionOutcome>(
                Error.Unauthorized("Auth.Unauthorized", "Authentication is required.")));
        }

        return authService.ChangePasswordAsync(
            currentUserContext.UserId.Value,
            command.CurrentPassword,
            command.NewPassword,
            cancellationToken);
    }
}

internal sealed class ChangePasswordEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("/auth/change-password", async (
            ChangePasswordRequest request,
            HttpContext httpContext,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(
                new ChangePasswordCommand(request.EffectiveCurrentPassword, request.NewPassword),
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
        })
        .RequireAuthorization()
        .WithTags("IdentityAccess");
    }
}