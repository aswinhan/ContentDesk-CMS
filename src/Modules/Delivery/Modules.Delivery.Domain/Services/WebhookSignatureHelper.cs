namespace Modules.Delivery.Domain.Services;

public static class WebhookSignatureHelper
{
    public static (string HeaderValue, string Preview) ComputeSignatureHeader(
        byte[] secretBytes,
        long unixTimestampSeconds,
        string payloadJson)
    {
        var canonical = $"{unixTimestampSeconds}.{payloadJson}";
        var digest = HMACSHA256.HashData(secretBytes, Encoding.UTF8.GetBytes(canonical));
        var hex = Convert.ToHexStringLower(digest);
        var full = $"t={unixTimestampSeconds},v1={hex}";
        var preview = $"X-ContentDesk-Signature: t={unixTimestampSeconds},v1={hex[..Math.Min(12, hex.Length)]}...";
        return (full, preview);
    }

    public static bool VerifySignatureHeader(
        byte[] secretBytes,
        string signatureHeader,
        string payloadJson,
        long currentUnixSeconds,
        long replayWindowSeconds = 300)
    {
        if (string.IsNullOrWhiteSpace(signatureHeader))
        {
            return false;
        }

        long? parsedTs = null;
        string? parsedV1 = null;

        foreach (var part in signatureHeader.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (part.StartsWith("t=", StringComparison.Ordinal) && long.TryParse(part[2..], out var ts))
            {
                parsedTs = ts;
            }
            else if (part.StartsWith("v1=", StringComparison.Ordinal))
            {
                parsedV1 = part[3..];
            }
        }

        if (!parsedTs.HasValue || string.IsNullOrWhiteSpace(parsedV1))
        {
            return false;
        }

        if (Math.Abs(currentUnixSeconds - parsedTs.Value) > replayWindowSeconds)
        {
            return false;
        }

        var expected = ComputeSignatureHeader(secretBytes, parsedTs.Value, payloadJson);
        var expectedBytes = Encoding.ASCII.GetBytes(expected.HeaderValue);
        var actualBytes = Encoding.ASCII.GetBytes($"t={parsedTs.Value},v1={parsedV1}");

        return expectedBytes.Length == actualBytes.Length &&
               CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes);
    }
}
