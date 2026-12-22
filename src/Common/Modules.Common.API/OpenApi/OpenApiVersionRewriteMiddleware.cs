namespace Modules.Common.API.OpenApi;

public sealed class OpenApiVersionRewriteMiddleware(RequestDelegate next)
{
    private const string TargetOpenApiVersion = "3.0.3";

    public async Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        if (!context.Request.Path.StartsWithSegments("/openapi", StringComparison.OrdinalIgnoreCase))
        {
            await next(context);
            return;
        }

        var originalBody = context.Response.Body;
        await using var bufferStream = new MemoryStream();
        context.Response.Body = bufferStream;

        try
        {
            await next(context);

            bufferStream.Position = 0;
            if (context.Response.StatusCode == StatusCodes.Status200OK &&
                context.Response.ContentType?.Contains("json", StringComparison.OrdinalIgnoreCase) == true)
            {
                var node = await JsonNode.ParseAsync(bufferStream, cancellationToken: context.RequestAborted);
                if (node is JsonObject jsonObject &&
                    jsonObject["openapi"] is JsonValue versionValue &&
                    versionValue.TryGetValue<string>(out var version) &&
                    (version.StartsWith("3.1", StringComparison.Ordinal) ||
                     string.Equals(version, "3.0.4", StringComparison.Ordinal)))
                {
                    jsonObject["openapi"] = TargetOpenApiVersion;
                    var rewrittenBytes = Encoding.UTF8.GetBytes(jsonObject.ToJsonString());
                    context.Response.ContentLength = rewrittenBytes.Length;
                    await originalBody.WriteAsync(rewrittenBytes, context.RequestAborted);
                    return;
                }

                bufferStream.Position = 0;
            }

            await bufferStream.CopyToAsync(originalBody, context.RequestAborted);
        }
        finally
        {
            context.Response.Body = originalBody;
        }
    }
}
