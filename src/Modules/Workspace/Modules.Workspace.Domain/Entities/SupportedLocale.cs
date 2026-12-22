namespace Modules.Workspace.Domain.Entities;

public sealed class SupportedLocale
{
    public const string MandatoryBaseCode = "en-US";

    private SupportedLocale()
    {
    }

    public string LocaleCode { get; private set; } = string.Empty;
    public string DisplayName { get; private set; } = string.Empty;
    public bool IsMandatoryBase { get; private set; }
    public string? FallbackLocaleCode { get; private set; }
    public string FallbackChainJson { get; private set; } = "[]";
    public bool IsActive { get; private set; }

    public static SupportedLocale Create(
        string localeCode,
        string displayName,
        bool isMandatoryBase,
        IReadOnlyList<string> fallbackChain,
        bool isActive)
    {
        Guard.AgainstNullOrWhiteSpace(localeCode);
        Guard.AgainstNullOrWhiteSpace(displayName);

        var trimmedCode = localeCode.Trim();
        if (isMandatoryBase && !string.Equals(trimmedCode, MandatoryBaseCode, StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException("Only en-US may be designated as the mandatory base locale.", nameof(isMandatoryBase));
        }

        var normalizedBase = string.Equals(trimmedCode, MandatoryBaseCode, StringComparison.OrdinalIgnoreCase);
        var normalizedChain = normalizedBase
            ? Array.Empty<string>()
            : NormalizeFallbackChain(trimmedCode, fallbackChain);

        return new SupportedLocale
        {
            LocaleCode = normalizedBase ? MandatoryBaseCode : trimmedCode,
            DisplayName = displayName.Trim(),
            IsMandatoryBase = normalizedBase,
            FallbackLocaleCode = normalizedChain.FirstOrDefault(),
            FallbackChainJson = JsonSerializer.Serialize(normalizedChain),
            IsActive = normalizedBase || isActive
        };
    }

    public void Update(string? displayName, bool? isActive, IReadOnlyList<string>? fallbackChain)
    {
        if (IsMandatoryBase)
        {
            IsActive = true;
            FallbackLocaleCode = null;
            FallbackChainJson = "[]";
            return;
        }

        if (!string.IsNullOrWhiteSpace(displayName))
        {
            DisplayName = displayName.Trim();
        }

        if (isActive.HasValue)
        {
            IsActive = isActive.Value;
        }

        if (fallbackChain is not null)
        {
            var normalizedChain = NormalizeFallbackChain(LocaleCode, fallbackChain);
            FallbackLocaleCode = normalizedChain.FirstOrDefault();
            FallbackChainJson = JsonSerializer.Serialize(normalizedChain);
        }
    }

    public IReadOnlyList<string> GetFallbackChain()
    {
        try
        {
            return JsonSerializer.Deserialize<string[]>(FallbackChainJson) ?? [];
        }
        catch
        {
            return [];
        }
    }

    private static string[] NormalizeFallbackChain(string selfCode, IReadOnlyList<string> rawChain)
    {
        var list = rawChain
            .Where(item => !string.IsNullOrWhiteSpace(item) && !string.Equals(item.Trim(), selfCode, StringComparison.OrdinalIgnoreCase))
            .Select(item => item.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (!list.Any(item => string.Equals(item, MandatoryBaseCode, StringComparison.OrdinalIgnoreCase)))
        {
            list.Add(MandatoryBaseCode);
        }

        return [.. list];
    }
}