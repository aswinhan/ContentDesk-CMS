namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class DeliveryEndpointService
{
    private static string BuildDeliveryJson(
        ProjectInfoDto project,
        EnvironmentInfoDto env,
        bool isAlias,
        ContainerInfoDto container,
        CachedContainerDeliverySnapshot snapshot,
        IReadOnlyList<SupportedLocaleInfoDto> supportedLocales,
        string requestedLocale,
        string format,
        string include)
    {
        var fallbackChain = BuildFallbackChain(requestedLocale, supportedLocales);
        var restrictToApproved = isAlias || env.IsActiveProduction;
        var includeStaticText = include != "svgs";
        var includeSvgs = include != "statictext";

        var resolvedStaticTexts = new List<(string Key, string Value, string ResolvedLocale, bool Fallback, string Status)>();
        var resolvedSvgs = new List<(string Key, string Url, string ResolvedLocale, bool Fallback, string Sha256)>();
        var fallbackCount = 0;

        if (includeStaticText)
        {
            foreach (var key in snapshot.StaticTexts)
            {
                var (val, loc, fb, status) = ResolveStaticTextValue(key, requestedLocale, fallbackChain, restrictToApproved);
                if (fb) fallbackCount++;
                resolvedStaticTexts.Add((key.KeyIdentifier, val, loc, fb, status));
            }
        }

        if (includeSvgs)
        {
            foreach (var svg in snapshot.Svgs)
            {
                var (variant, fb) = ResolveSvgVariant(svg, requestedLocale, fallbackChain);
                if (variant is null) continue;
                if (fb) fallbackCount++;
                resolvedSvgs.Add((svg.KeyIdentifier, $"/assets/svgs/{variant.LocaleCode}/{svg.KeyIdentifier}.svg", variant.LocaleCode, fb, variant.Sha256Checksum));
            }
        }

        using var ms = new MemoryStream();
        using (var writer = new Utf8JsonWriter(ms, new JsonWriterOptions { Indented = true }))
        {
            writer.WriteStartObject();
            if (format == "flat")
            {
                foreach (var item in resolvedStaticTexts) writer.WriteString(item.Key, item.Value);
                foreach (var svg in resolvedSvgs) writer.WriteString(svg.Key, svg.Url);
            }
            else
            {
                writer.WriteStartObject("meta");
                writer.WriteString("project", project.Slug);
                writer.WriteString("alias", isAlias ? "production" : env.Name);
                writer.WriteString("resolvedEnvironment", env.Name);
                writer.WriteString("container", container.Slug);
                writer.WriteString("requestedLocale", requestedLocale);
                writer.WriteString("format", format);
                writer.WriteBoolean("fallbackActive", fallbackCount > 0);
                writer.WriteNumber("fallbackCount", fallbackCount);
                writer.WriteEndObject();

                if (includeStaticText)
                {
                    writer.WriteStartObject("staticText");
                    foreach (var item in resolvedStaticTexts)
                    {
                        writer.WriteStartObject(item.Key);
                        writer.WriteString("value", item.Value);
                        writer.WriteString("resolvedLocale", item.ResolvedLocale);
                        writer.WriteBoolean("fallback", item.Fallback);
                        writer.WriteString("status", item.Status);
                        writer.WriteEndObject();
                    }
                    writer.WriteEndObject();
                }

                if (includeSvgs)
                {
                    writer.WriteStartObject("svgs");
                    foreach (var svg in resolvedSvgs)
                    {
                        writer.WriteStartObject(svg.Key);
                        writer.WriteString("url", svg.Url);
                        writer.WriteString("resolvedLocale", svg.ResolvedLocale);
                        writer.WriteBoolean("fallback", svg.Fallback);
                        writer.WriteString("sha256", svg.Sha256);
                        writer.WriteEndObject();
                    }
                    writer.WriteEndObject();
                }
            }
            writer.WriteEndObject();
        }

        return Encoding.UTF8.GetString(ms.ToArray());
    }
}
