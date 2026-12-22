namespace Modules.IdentityAccess.Features.Abstractions;

internal static class RefreshCookieHelper
{
    public const string CookieName = "contentdesk_refresh";
    public const string CookiePath = "/api/v1/auth";

    public static void AppendRefreshCookie(
        HttpContext httpContext,
        string rawRefreshToken,
        DateTimeOffset expiresAtUtc)
    {
        ArgumentNullException.ThrowIfNull(httpContext);

        httpContext.Response.Cookies.Append(
            CookieName,
            rawRefreshToken,
            new CookieOptions
            {
                HttpOnly = true,
                Secure = true,
                SameSite = SameSiteMode.Strict,
                Path = CookiePath,
                Expires = expiresAtUtc,
                IsEssential = true
            });
    }

    public static void ClearRefreshCookie(HttpContext httpContext)
    {
        ArgumentNullException.ThrowIfNull(httpContext);

        httpContext.Response.Cookies.Delete(
            CookieName,
            new CookieOptions
            {
                HttpOnly = true,
                Secure = true,
                SameSite = SameSiteMode.Strict,
                Path = CookiePath
            });
    }
}

internal static partial class PasswordValidationRules
{
    public static IRuleBuilderOptions<T, string> MustMeetCorporatePasswordPolicy<T>(
        this IRuleBuilder<T, string> ruleBuilder) =>
        ruleBuilder
            .NotEmpty().WithMessage("Password is required.")
            .MinimumLength(12).WithMessage("Password must be at least 12 characters.")
            .Matches("[A-Z]").WithMessage("Password must contain at least one uppercase letter.")
            .Matches("[a-z]").WithMessage("Password must contain at least one lowercase letter.")
            .Matches("[0-9]").WithMessage("Password must contain at least one number.")
            .Matches("[^A-Za-z0-9]").WithMessage("Password must contain at least one special character.");
}