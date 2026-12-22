namespace ContentDesk.UnitTests;

public sealed class DeliveryDomainAndSsrfTests
{
    [Fact]
    public void WebhookSignatureHelper_Should_VerifyValidSignature_And_RejectTamperOrReplay()
    {
        var secret = Encoding.UTF8.GetBytes("whsec_super_secret_test_key_2026");
        const string body = """{"event":"production.alias_switched","project":"zelda"}""";
        const long nowTs = 1_766_000_000;

        var (header, preview) = WebhookSignatureHelper.ComputeSignatureHeader(secret, nowTs, body);
        preview.ShouldStartWith("X-ContentDesk-Signature: t=1766000000,v1=");

        WebhookSignatureHelper.VerifySignatureHeader(secret, header, body, nowTs + 30).ShouldBeTrue();
        WebhookSignatureHelper.VerifySignatureHeader(secret, header, body + " ", nowTs + 30).ShouldBeFalse();
        WebhookSignatureHelper.VerifySignatureHeader(secret, header, body, nowTs + 400).ShouldBeFalse();
    }

    [Theory]
    [InlineData("127.0.0.1", true)]
    [InlineData("::1", true)]
    [InlineData("169.254.169.254", true)]
    [InlineData("10.0.0.12", true)]
    [InlineData("172.16.4.1", true)]
    [InlineData("192.168.1.50", true)]
    [InlineData("fc00::1", true)]
    [InlineData("20.112.52.29", false)]
    public void SsrfGuard_Should_BlockPrivateLoopbackAndMetadataRanges(string ipText, bool shouldBlock)
    {
        var ip = IPAddress.Parse(ipText);
        WebhookSsrfGuard.IsBlockedIpAddress(ip).ShouldBe(shouldBlock);
    }

    [Fact]
    public void WebhookAllowedHost_Should_MatchExactAndSubdomainWildcards()
    {
        var exact = WebhookAllowedHost.Create(Guid.NewGuid(), "hooks.abb.com", null, DateTimeOffset.UnixEpoch);
        exact.MatchesHost("hooks.abb.com").ShouldBeTrue();
        exact.MatchesHost("evil.abb.com").ShouldBeFalse();

        var wildcard = WebhookAllowedHost.Create(Guid.NewGuid(), "*.abb.com", null, DateTimeOffset.UnixEpoch);
        wildcard.MatchesHost("events.abb.com").ShouldBeTrue();
        wildcard.MatchesHost("abb.com").ShouldBeFalse();
        wildcard.MatchesHost("evil-abb.com").ShouldBeFalse();
    }
}
