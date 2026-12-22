namespace Modules.Delivery.Infrastructure.Services;

public interface IDnsResolver
{
    Task<IPAddress[]> ResolveHostAddressesAsync(string hostName, CancellationToken cancellationToken);
}

internal sealed class SystemDnsResolver : IDnsResolver
{
    public Task<IPAddress[]> ResolveHostAddressesAsync(string hostName, CancellationToken cancellationToken) =>
        Dns.GetHostAddressesAsync(hostName, cancellationToken);
}

public interface IWebhookSsrfGuard
{
    Task<Result<Uri>> ValidateUrlAsync(
        string rawUrl,
        bool requireAllowlist,
        CancellationToken cancellationToken = default);
}

public sealed class WebhookSsrfGuard(
    DeliveryDbContext dbContext,
    IDnsResolver dnsResolver) : IWebhookSsrfGuard
{
    public async Task<Result<Uri>> ValidateUrlAsync(
        string rawUrl,
        bool requireAllowlist,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(rawUrl) || !Uri.TryCreate(rawUrl.Trim(), UriKind.Absolute, out var uri))
        {
            return Result.Failure<Uri>(Error.Validation("Webhook.InvalidUrl", "Webhook endpoint URL is not a valid absolute URI."));
        }

        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<Uri>(Error.Validation("Webhook.HttpsRequired", "Webhook endpoint URL must use HTTPS (https://...)."));
        }

        var host = uri.DnsSafeHost.ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(host) || host == "localhost" || host.EndsWith(".local", StringComparison.Ordinal))
        {
            return Result.Failure<Uri>(Error.Forbidden("Webhook.SsrfBlocked", $"Host '{host}' is blocked by the SSRF firewall."));
        }

        if (IPAddress.TryParse(host, out var literalIp))
        {
            if (IsBlockedIpAddress(literalIp))
            {
                return Result.Failure<Uri>(Error.Forbidden("Webhook.SsrfBlocked", $"IP address '{literalIp}' is blocked by the SSRF firewall."));
            }
        }

        if (requireAllowlist)
        {
            var allowlist = await dbContext.WebhookAllowedHosts.AsNoTracking().ToListAsync(cancellationToken);
            if (!allowlist.Any(entry => entry.MatchesHost(host)))
            {
                return Result.Failure<Uri>(Error.Forbidden(
                    "Webhook.HostNotAllowlisted",
                    $"Hostname '{host}' is not in Admin's Webhook Allowed Hostnames allowlist."));
            }
        }

        if (!IPAddress.TryParse(host, out _))
        {
            IPAddress[] resolved;
            try
            {
                resolved = await dnsResolver.ResolveHostAddressesAsync(host, cancellationToken);
            }
            catch (SocketException ex)
            {
                return Result.Failure<Uri>(Error.Validation(
                    "Webhook.DnsResolutionFailed",
                    $"Unable to resolve webhook hostname '{host}': {ex.Message}"));
            }

            if (resolved.Length == 0 || resolved.Any(IsBlockedIpAddress))
            {
                return Result.Failure<Uri>(Error.Forbidden(
                    "Webhook.SsrfBlocked",
                    $"Resolved IP address for '{host}' points to a blocked internal/metadata network range."));
            }
        }

        return Result.Success(uri);
    }

    public static bool IsBlockedIpAddress(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        if (IPAddress.IsLoopback(address) ||
            address.Equals(IPAddress.Any) ||
            address.Equals(IPAddress.IPv6Any) ||
            address.Equals(IPAddress.None) ||
            address.IsIPv6LinkLocal ||
            address.IsIPv6Multicast ||
            address.IsIPv6SiteLocal)
        {
            return true;
        }

        var bytes = address.GetAddressBytes();
        if (address.AddressFamily == AddressFamily.InterNetwork && bytes.Length == 4)
        {
            var b0 = bytes[0];
            var b1 = bytes[1];
            return b0 == 0                                   // 0.0.0.0/8
                   || b0 == 10                               // 10.0.0.0/8 (RFC 1918)
                   || b0 == 127                              // 127.0.0.0/8 (Loopback)
                   || (b0 == 169 && b1 == 254)               // 169.254.0.0/16 (Link-local / Cloud metadata)
                   || (b0 == 172 && b1 >= 16 && b1 <= 31)    // 172.16.0.0/12 (RFC 1918)
                   || (b0 == 192 && b1 == 168)               // 192.168.0.0/16 (RFC 1918)
                   || (b0 == 100 && b1 >= 64 && b1 <= 127)   // 100.64.0.0/10 (CGNAT)
                   || b0 >= 224;                             // Multicast / Reserved
        }

        if (address.AddressFamily == AddressFamily.InterNetworkV6 && bytes.Length == 16)
        {
            // fc00::/7 Unique Local Addresses
            return (bytes[0] & 0xFE) == 0xFC;
        }

        return false;
    }
}
