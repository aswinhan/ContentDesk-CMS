namespace Modules.Common.API.OpenApi;

public sealed class RemoveJsonPatchContentTypeTransformer : IOpenApiOperationTransformer
{
    public Task TransformAsync(
        OpenApiOperation operation,
        OpenApiOperationTransformerContext context,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(operation);

        if (operation.RequestBody?.Content is not null)
        {
            RemovePatchMediaTypes(operation.RequestBody.Content);
        }

        if (operation.Responses is not null)
        {
            foreach (var response in operation.Responses.Values)
            {
                if (response.Content is not null)
                {
                    RemovePatchMediaTypes(response.Content);
                }
            }
        }

        return Task.CompletedTask;
    }

    private static void RemovePatchMediaTypes(IDictionary<string, OpenApiMediaType> content)
    {
        var keysToRemove = content.Keys
            .Where(mediaType =>
                string.Equals(mediaType, "application/json-patch+json", StringComparison.OrdinalIgnoreCase) ||
                (mediaType.StartsWith("application/", StringComparison.OrdinalIgnoreCase) &&
                 mediaType.EndsWith("+json", StringComparison.OrdinalIgnoreCase)))
            .ToArray();

        foreach (var key in keysToRemove)
        {
            content.Remove(key);
        }
    }
}
