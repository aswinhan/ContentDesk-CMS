namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class DeliveryEndpointService
{
    private static List<string> BuildFallbackChain(
        string requestedLocale,
        IReadOnlyList<SupportedLocaleInfoDto> supportedLocales)
    {
        var chain = new List<string> { requestedLocale };
        var matched = supportedLocales.FirstOrDefault(l => string.Equals(l.LocaleCode, requestedLocale, StringComparison.OrdinalIgnoreCase));
        if (matched is not null)
        {
            foreach (var fb in matched.FallbackChain)
            {
                if (!chain.Contains(fb, StringComparer.OrdinalIgnoreCase))
                {
                    chain.Add(fb);
                }
            }
        }

        if (!chain.Contains("en-US", StringComparer.OrdinalIgnoreCase))
        {
            chain.Add("en-US");
        }

        return chain;
    }

    private static (string Value, string ResolvedLocale, bool Fallback, string Status) ResolveStaticTextValue(
        CatalogStaticTextReadItemDto key,
        string requestedLocale,
        List<string> fallbackChain,
        bool restrictToApproved)
    {
        foreach (var candidateLocale in fallbackChain)
        {
            var entry = key.Values.FirstOrDefault(v => string.Equals(v.LocaleCode, candidateLocale, StringComparison.OrdinalIgnoreCase));
            if (entry is null || string.IsNullOrWhiteSpace(entry.ValueText) ||
                string.Equals(entry.Status, "Missing", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var isBase = string.Equals(entry.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase);
            if (!isBase && restrictToApproved &&
                !string.Equals(entry.Status, "Published", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(entry.Status, "Approved", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var isFallback = !string.Equals(entry.LocaleCode, requestedLocale, StringComparison.OrdinalIgnoreCase);
            return (entry.ValueText, entry.LocaleCode, isFallback, entry.Status.ToLowerInvariant());
        }

        var enUs = key.Values.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase));
        return (enUs?.ValueText ?? string.Empty, "en-US", !string.Equals(requestedLocale, "en-US", StringComparison.OrdinalIgnoreCase), "published");
    }

    private static (CatalogSvgVariantReadDto? Variant, bool Fallback) ResolveSvgVariant(
        CatalogSvgReadItemDto svg,
        string requestedLocale,
        List<string> fallbackChain)
    {
        foreach (var candidateLocale in fallbackChain)
        {
            var variant = svg.Variants.FirstOrDefault(v =>
                string.Equals(v.LocaleCode, candidateLocale, StringComparison.OrdinalIgnoreCase) &&
                !string.IsNullOrWhiteSpace(v.SanitizedSvgXml));
            if (variant is not null)
            {
                var isFallback = !string.Equals(variant.LocaleCode, requestedLocale, StringComparison.OrdinalIgnoreCase);
                return (variant, isFallback);
            }
        }

        var enUs = svg.Variants.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase));
        return (enUs, !string.Equals(requestedLocale, "en-US", StringComparison.OrdinalIgnoreCase));
    }
}
