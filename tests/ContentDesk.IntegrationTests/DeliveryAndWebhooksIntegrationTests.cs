namespace ContentDesk.IntegrationTests;

internal sealed class StubTestDnsResolver : IDnsResolver
{
    public Task<System.Net.IPAddress[]> ResolveHostAddressesAsync(string hostName, CancellationToken cancellationToken)
    {
        if (hostName.Contains("metadata", StringComparison.OrdinalIgnoreCase))
        {
            return Task.FromResult(new[] { System.Net.IPAddress.Parse("169.254.169.254") });
        }

        return Task.FromResult(new[] { System.Net.IPAddress.Parse("20.112.52.29") });
    }
}

internal sealed class CapturingWebhookHttpHandler : HttpMessageHandler
{
    public List<(Uri Uri, string? SignatureHeader, string Body)> CapturedRequests { get; } = [];

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var body = request.Content is null ? string.Empty : await request.Content.ReadAsStringAsync(cancellationToken);
        var sig = request.Headers.TryGetValues("X-ContentDesk-Signature", out var values) ? values.FirstOrDefault() : null;
        CapturedRequests.Add((request.RequestUri!, sig, body));
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("{\"ok\":true}") };
    }
}

[Collection(SqlServer2025Collection.Name)]
public sealed partial class DeliveryAndWebhooksIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    private WebApplicationFactory<Program> CreateDeliveryFactory(CapturingWebhookHttpHandler webhookHandler)
    {
        var baseFactory = CreateFactory();
        return baseFactory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDnsResolver>();
                services.AddSingleton<IDnsResolver, StubTestDnsResolver>();
                services.AddHttpClient("WebhookDispatcher")
                    .ConfigurePrimaryHttpMessageHandler(() => webhookHandler);
            });
        });
    }

    [Fact]
    public async Task DeliveryRestApi_Should_AuthenticateViaSha256Token_FallbackEnUs_Return304_And_Revoke()
    {
        var handler = new CapturingWebhookHttpHandler();
        await using var factory = CreateDeliveryFactory(handler);
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");

        // 1. Provision production_alias token for Zelda
        var provRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/api-webhooks/tokens", adminToken, new
        {
            name = "M7 Integration Prod Token",
            projectId = M5SeedIds.ProjectZeldaId,
            scopeType = "production_alias",
            accessMode = "Read-Only"
        }));
        provRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var provJson = JsonNode.Parse(await provRes.Content.ReadAsStringAsync())!;
        var tokenId = provJson["token"]!["id"]!.GetValue<string>();
        var plainTextToken = provJson["plainTextToken"]!.GetValue<string>();
        plainTextToken.ShouldStartWith("cd_live_");

        // 2. Call Live Delivery REST endpoint (ja-JP falls back to en-US on prod-v2)
        const string deliveryUrl = "/api/v1/delivery/projects/zelda/env/production/containers/drive-sizing-wizard?locale=ja-JP&format=detailed";
        var delRes = await client.SendAsync(WithBearer(HttpMethod.Get, deliveryUrl, plainTextToken));
        delRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var etag = delRes.Headers.ETag?.ToString();
        etag.ShouldNotBeNullOrWhiteSpace();

        var delJson = JsonNode.Parse(await delRes.Content.ReadAsStringAsync())!;
        delJson["meta"]!["resolvedEnvironment"]!.GetValue<string>().ShouldBe("prod-v2");
        delJson["meta"]!["fallbackActive"]!.GetValue<bool>().ShouldBeTrue();
        delJson["staticText"]!["wizard.header.primary_cta"]!["resolvedLocale"]!.GetValue<string>().ShouldBe("en-US");

        // 3. ETag 304 Not Modified
        using var etagReq = WithBearer(HttpMethod.Get, deliveryUrl, plainTextToken);
        etagReq.Headers.TryAddWithoutValidation("If-None-Match", etag);
        (await client.SendAsync(etagReq)).StatusCode.ShouldBe(HttpStatusCode.NotModified);

        // 4. Flat format works
        var flatRes = await client.SendAsync(WithBearer(HttpMethod.Get,
            "/api/v1/delivery/projects/zelda/env/production/containers/drive-sizing-wizard?locale=de-DE&format=flat", plainTextToken));
        flatRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonNode.Parse(await flatRes.Content.ReadAsStringAsync())!["wizard.header.primary_cta"]!.GetValue<string>().ShouldContain("Antrieb");

        // 5. Cross-project or non-prod scope blocked with 403
        (await client.SendAsync(WithBearer(HttpMethod.Get,
            "/api/v1/delivery/projects/goselect/env/production/containers/checkout-and-quotes", plainTextToken)))
            .StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        // 6. Revoke token -> immediate 401
        (await client.SendAsync(WithBearer(HttpMethod.Delete, $"/api/v1/api-webhooks/tokens/{tokenId}", adminToken)))
            .StatusCode.ShouldBe(HttpStatusCode.NoContent);
        (await client.SendAsync(WithBearer(HttpMethod.Get, deliveryUrl, plainTextToken)))
            .StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }
}
