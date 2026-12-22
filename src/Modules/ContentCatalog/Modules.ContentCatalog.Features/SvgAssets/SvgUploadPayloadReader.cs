using System.Text;

namespace Modules.ContentCatalog.Features.SvgAssets;

internal static class SvgUploadPayloadReader
{
    private sealed record SvgJsonUploadBody(
        string? KeyPath,
        string? KeyIdentifier,
        string? Title,
        string? Description,
        string? SvgContent,
        string? FileName,
        string? ContentType,
        string? HotfixReason,
        string? MandatoryReason);

    public sealed record ParsedSvgUpload(
        string? KeyPath,
        string? Title,
        string? SvgContent,
        string? FileName,
        string? ContentType,
        string? MandatoryReason,
        Error? Error);

    public static async Task<ParsedSvgUpload> ReadAsync(
        HttpRequest request,
        string defaultFileName,
        CancellationToken ct)
    {
        if (request.HasFormContentType)
        {
            var form = await request.ReadFormAsync(ct);
            var file = form.Files.GetFile("file") ?? (form.Files.Count > 0 ? form.Files[0] : null);
            string? svgContent = null;
            string? fileName = defaultFileName;
            string? contentType = "image/svg+xml";

            if (file is not null)
            {
                if (file.Length > 2 * 1024 * 1024)
                {
                    return new ParsedSvgUpload(null, null, null, null, null, null,
                        Error.Validation("Catalog.SvgTooLarge", "SVG upload exceeds the 2 MB maximum size limit."));
                }

                fileName = file.FileName;
                contentType = file.ContentType;
                using var reader = new StreamReader(file.OpenReadStream(), Encoding.UTF8);
                svgContent = await reader.ReadToEndAsync(ct);
            }
            else
            {
                svgContent = FirstNonEmpty(form["svgContent"].ToString());
                fileName = FirstNonEmpty(form["fileName"].ToString()) ?? defaultFileName;
            }

            return new ParsedSvgUpload(
                FirstNonEmpty(form["keyPath"].ToString(), form["keyIdentifier"].ToString()),
                FirstNonEmpty(form["title"].ToString(), form["description"].ToString()),
                svgContent,
                fileName,
                contentType,
                FirstNonEmpty(form["mandatoryReason"].ToString(), form["hotfixReason"].ToString()),
                null);
        }

        if (!request.HasJsonContentType())
        {
            return new ParsedSvgUpload(null, null, null, null, null, null,
                Error.Validation("Catalog.UnsupportedContentType", "Upload SVG as multipart/form-data or application/json."));
        }

        SvgJsonUploadBody? jsonBody;
        try
        {
            jsonBody = await request.ReadFromJsonAsync<SvgJsonUploadBody>(ct);
        }
        catch (System.Text.Json.JsonException)
        {
            return new ParsedSvgUpload(null, null, null, null, null, null,
                Error.Validation("Catalog.InvalidJson", "Invalid JSON payload for SVG upload."));
        }

        if (jsonBody is null)
        {
            return new ParsedSvgUpload(null, null, null, null, null, null,
                Error.Validation("Catalog.EmptyBody", "Request body is required."));
        }

        return new ParsedSvgUpload(
            FirstNonEmpty(jsonBody.KeyPath, jsonBody.KeyIdentifier),
            FirstNonEmpty(jsonBody.Title, jsonBody.Description),
            jsonBody.SvgContent,
            FirstNonEmpty(jsonBody.FileName) ?? defaultFileName,
            jsonBody.ContentType,
            FirstNonEmpty(jsonBody.MandatoryReason, jsonBody.HotfixReason),
            null);
    }

    public static string? FirstNonEmpty(params string?[] candidates) =>
        candidates.FirstOrDefault(value => !string.IsNullOrWhiteSpace(value))?.Trim();
}
