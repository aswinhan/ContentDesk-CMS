namespace ContentDesk.Host.RateLimiting;

internal sealed class AuthRateLimitPartitionMiddleware(RequestDelegate next)
{
    public const string EmailItemKey = "__ContentDesk_RateLimitEmail";
    private const int MaxInspectionBytes = 16 * 1024;

    public async Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        if (HttpMethods.IsPost(context.Request.Method) &&
            IsAuthEndpoint(context.Request.Path) &&
            context.Request.ContentType?.Contains("application/json", StringComparison.OrdinalIgnoreCase) == true &&
            context.Request.ContentLength is null or <= MaxInspectionBytes)
        {
            context.Request.EnableBuffering();
            try
            {
                using var document = await JsonDocument.ParseAsync(
                    context.Request.Body,
                    cancellationToken: context.RequestAborted);

                if (document.RootElement.ValueKind == JsonValueKind.Object)
                {
                    foreach (var property in document.RootElement.EnumerateObject())
                    {
                        if (string.Equals(property.Name, "email", StringComparison.OrdinalIgnoreCase) &&
                            property.Value.ValueKind == JsonValueKind.String)
                        {
                            var normalized = property.Value.GetString()?.Trim().ToLowerInvariant();
                            if (!string.IsNullOrEmpty(normalized))
                            {
                                context.Items[EmailItemKey] = normalized;
                            }

                            break;
                        }
                    }
                }
            }
            catch (JsonException)
            {
                // Let model binding/validation handle malformed JSON payloads.
            }
            finally
            {
                if (context.Request.Body.CanSeek)
                {
                    context.Request.Body.Position = 0;
                }
            }
        }

        await next(context);
    }

    private static bool IsAuthEndpoint(PathString path) =>
        path.Equals("/api/v1/auth/signin", StringComparison.OrdinalIgnoreCase) ||
        path.Equals("/api/v1/auth/login", StringComparison.OrdinalIgnoreCase) ||
        path.Equals("/api/v1/auth/signup", StringComparison.OrdinalIgnoreCase);
}