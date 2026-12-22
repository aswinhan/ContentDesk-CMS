namespace Modules.ContentCatalog.Infrastructure.Services;

public sealed record SanitizedSvgResult(
    string SanitizedXml,
    string Sha256Checksum,
    int ByteSize);

public sealed class SvgSanitizerService
{
    private static readonly string[] AllowedSvgTags =
    [
        "svg", "g", "path", "circle", "rect", "line", "polyline", "polygon",
        "ellipse", "text", "tspan", "defs", "lineargradient", "radialgradient",
        "stop", "clippath", "mask", "use", "title", "desc", "pattern", "marker"
    ];

    private static readonly string[] AllowedSvgAttributes =
    [
        "xmlns", "viewbox", "width", "height", "x", "y", "x1", "y1", "x2", "y2",
        "cx", "cy", "r", "rx", "ry", "d", "points", "fill", "fill-opacity",
        "fill-rule", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
        "stroke-dasharray", "stroke-opacity", "transform", "opacity", "font-size",
        "font-family", "font-weight", "text-anchor", "dominant-baseline", "class",
        "id", "offset", "stop-color", "stop-opacity", "gradientunits",
        "gradienttransform", "clip-path", "mask", "preserveaspectratio"
    ];

    public static Result<SanitizedSvgResult> ValidateAndSanitize(
        string rawSvgXml,
        string? fileName = null,
        string? contentType = null)
    {
        if (!string.IsNullOrWhiteSpace(fileName) &&
            !fileName.Trim().EndsWith(".svg", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<SanitizedSvgResult>(
                Error.Validation("Catalog.InvalidSvgExtension", $"Rejected '{fileName}': only .svg vector files are accepted."));
        }

        if (!string.IsNullOrWhiteSpace(contentType) &&
            !contentType.Contains("svg", StringComparison.OrdinalIgnoreCase) &&
            !contentType.Contains("xml", StringComparison.OrdinalIgnoreCase) &&
            !contentType.Contains("text/plain", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(contentType.Trim(), "application/octet-stream", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<SanitizedSvgResult>(
                Error.Validation("Catalog.InvalidSvgContentType", $"Rejected content type '{contentType}': only image/svg+xml is permitted."));
        }

        if (string.IsNullOrWhiteSpace(rawSvgXml))
        {
            return Result.Failure<SanitizedSvgResult>(
                Error.Validation("Catalog.EmptySvg", "SVG markup cannot be empty."));
        }

        // XXE & Billion Laughs protection: strictly prohibit DTDs and external resolvers
        try
        {
            var settings = new XmlReaderSettings
            {
                DtdProcessing = DtdProcessing.Prohibit,
                XmlResolver = null,
                MaxCharactersFromEntities = 0,
                MaxCharactersInDocument = 4_000_000,
                IgnoreComments = true,
                IgnoreProcessingInstructions = true
            };

            using var stringReader = new StringReader(rawSvgXml.Trim());
            using var xmlReader = XmlReader.Create(stringReader, settings);
            var document = XDocument.Load(xmlReader, System.Xml.Linq.LoadOptions.None);

            if (document.Root is null ||
                !string.Equals(document.Root.Name.LocalName, "svg", StringComparison.OrdinalIgnoreCase))
            {
                return Result.Failure<SanitizedSvgResult>(
                    Error.Validation("Catalog.InvalidSvgRoot", "Uploaded XML must contain a root <svg> element."));
            }
        }
        catch (XmlException ex)
        {
            return Result.Failure<SanitizedSvgResult>(
                Error.Validation("Catalog.UnsafeOrMalformedSvg", $"SVG XML failed strict XXE/well-formedness validation: {ex.Message}"));
        }

        var sanitizer = CreateSvgSanitizer();
        var sanitized = sanitizer.Sanitize(rawSvgXml.Trim());

        if (string.IsNullOrWhiteSpace(sanitized) ||
            !sanitized.Contains("<svg", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<SanitizedSvgResult>(
                Error.Validation("Catalog.SvgSanitizationFailed", "SVG markup did not retain a valid <svg> root after sanitization."));
        }

        var byteSize = Encoding.UTF8.GetByteCount(sanitized);
        var checksum = CatalogHashHelper.ComputeSha256Hex(sanitized);
        return Result.Success(new SanitizedSvgResult(sanitized, checksum, byteSize));
    }

    private static HtmlSanitizer CreateSvgSanitizer()
    {
        var sanitizer = new HtmlSanitizer();
        sanitizer.AllowedTags.Clear();
        foreach (var tag in AllowedSvgTags)
        {
            sanitizer.AllowedTags.Add(tag);
        }

        sanitizer.AllowedAttributes.Clear();
        foreach (var attr in AllowedSvgAttributes)
        {
            sanitizer.AllowedAttributes.Add(attr);
        }

        sanitizer.AllowedSchemes.Clear();
        sanitizer.AllowedSchemes.Add("https");
        sanitizer.AllowedSchemes.Add("http");
        sanitizer.AllowedCssProperties.Clear();
        sanitizer.KeepChildNodes = false;
        return sanitizer;
    }
}
