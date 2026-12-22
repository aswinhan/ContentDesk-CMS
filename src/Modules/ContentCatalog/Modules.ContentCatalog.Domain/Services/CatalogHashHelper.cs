namespace Modules.ContentCatalog.Domain.Services;

public static class CatalogHashHelper
{
    public static string NormalizeLineEndings(string value) =>
        (value ?? string.Empty).Replace("\r\n", "\n", StringComparison.Ordinal);

    public static byte[] ComputeSha256Bytes(string value)
    {
        var normalized = NormalizeLineEndings(value);
        return SHA256.HashData(Encoding.UTF8.GetBytes(normalized));
    }

    public static string ComputeSha256Hex(string value) =>
        Convert.ToHexStringLower(ComputeSha256Bytes(value));
}
