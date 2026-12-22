namespace Modules.Common.API.Results;

public static class CustomResults
{
    public static IResult Problem(Result result)
    {
        ArgumentNullException.ThrowIfNull(result);

        if (result.IsSuccess)
        {
            throw new InvalidOperationException("Cannot convert a successful result to a Problem response.");
        }

        return Problem(result.Error);
    }

    public static IResult Problem(Error error)
    {
        ArgumentNullException.ThrowIfNull(error);

        var (statusCode, title, typeUri) = error.Type switch
        {
            ErrorType.Validation => (
                StatusCodes.Status400BadRequest,
                "Bad Request",
                "https://tools.ietf.org/html/rfc7231#section-6.5.1"),
            ErrorType.Unauthorized => (
                StatusCodes.Status401Unauthorized,
                "Unauthorized",
                "https://tools.ietf.org/html/rfc7235#section-3.1"),
            ErrorType.Forbidden => (
                StatusCodes.Status403Forbidden,
                "Forbidden",
                "https://tools.ietf.org/html/rfc7231#section-6.5.3"),
            ErrorType.NotFound => (
                StatusCodes.Status404NotFound,
                "Not Found",
                "https://tools.ietf.org/html/rfc7231#section-6.5.4"),
            ErrorType.Conflict => (
                StatusCodes.Status409Conflict,
                "Conflict",
                "https://tools.ietf.org/html/rfc7231#section-6.5.8"),
            _ => (
                StatusCodes.Status500InternalServerError,
                "Internal Server Error",
                "https://tools.ietf.org/html/rfc7231#section-6.6.1")
        };

        var extensions = new Dictionary<string, object?>
        {
            ["code"] = error.Code
        };

        if (error.ValidationErrors is { Count: > 0 })
        {
            extensions["errors"] = error.ValidationErrors;
        }

        return Microsoft.AspNetCore.Http.Results.Problem(
            title: title,
            detail: error.Description,
            statusCode: statusCode,
            type: typeUri,
            extensions: extensions);
    }
}
