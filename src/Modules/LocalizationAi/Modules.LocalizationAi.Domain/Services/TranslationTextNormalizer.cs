namespace Modules.LocalizationAi.Domain.Services;

public static class TranslationTextNormalizer
{
    public static string NormalizeForHash(string text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return string.Empty;
        }

        return text.Trim().Replace("\r\n", "\n", StringComparison.Ordinal);
    }

    public static byte[] ComputeSourceHash(string text)
    {
        var normalized = NormalizeForHash(text);
        return SHA256.HashData(Encoding.UTF8.GetBytes(normalized));
    }
}
