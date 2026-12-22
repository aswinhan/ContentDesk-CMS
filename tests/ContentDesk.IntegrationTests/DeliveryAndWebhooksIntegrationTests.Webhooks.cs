namespace ContentDesk.IntegrationTests;

public sealed partial class DeliveryAndWebhooksIntegrationTests
{
    private static readonly string[] AliasSwitchEvents = ["production.alias_switched"];
    private static readonly string[] FullWebhookEvents = ["production.alias_switched", "hotfix.applied", "import.completed"];

    [Fact]
    public async Task OfflineExports_And_SsrfGuardedSignedWebhooks_Should_Work()
    {
        var handler = new CapturingWebhookHttpHandler();
        await using var factory = CreateDeliveryFactory(handler);
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");

        // 1. Offline .json export
        var jsonUrl = $"/api/v1/delivery/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaStageId:D}/containers/{M5SeedIds.ContainerZeldaStageDriveSizingId:D}/export/json?locale=ja-JP&applyFallback=true";
        var jsonRes = await client.SendAsync(WithBearer(HttpMethod.Get, jsonUrl, adminToken));
        jsonRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonNode.Parse(await jsonRes.Content.ReadAsStringAsync())!["wizard.torque.formula_hint"]!.GetValue<string>().ShouldContain("λ = 2π");

        // 2. Offline .xlsx export (blank targets stay empty by default!)
        var xlsxUrl = $"/api/v1/delivery/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaStageId:D}/containers/{M5SeedIds.ContainerZeldaStageDriveSizingId:D}/export/xlsx?includeFallback=false";
        var xlsxRes = await client.SendAsync(WithBearer(HttpMethod.Get, xlsxUrl, adminToken));
        xlsxRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var xlsxBytes = await xlsxRes.Content.ReadAsByteArrayAsync();
        using (var ms = new MemoryStream(xlsxBytes))
        using (var wb = new XLWorkbook(ms))
        {
            var ws = wb.Worksheet("StaticText");
            ws.Cell(1, 1).GetString().ShouldBe("Key");
            ws.Cell(1, 2).GetString().ShouldBe("en_US");
            // Verify missing target locale column stays empty when includeFallback=false
            var headers = Enumerable.Range(1, 10).Select(c => ws.Cell(1, c).GetString()).ToList();
            var jaCol = headers.FindIndex(h => h == "ja_JP") + 1;
            if (jaCol > 0)
            {
                ws.Cell(2, jaCol).GetString().ShouldBeEmpty();
            }
        }

        // 3. Offline SVG .zip export
        var zipUrl = $"/api/v1/delivery/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaStageId:D}/containers/{M5SeedIds.ContainerZeldaStageMotorWiringId:D}/export/svgs-zip";
        var zipRes = await client.SendAsync(WithBearer(HttpMethod.Get, zipUrl, adminToken));
        zipRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        using (var zipMs = new MemoryStream(await zipRes.Content.ReadAsByteArrayAsync()))
        using (var archive = new ZipArchive(zipMs, ZipArchiveMode.Read))
        {
            archive.Entries.ShouldContain(e => e.FullName == "manifest.json");
            archive.Entries.ShouldContain(e => e.FullName.EndsWith(".svg", StringComparison.OrdinalIgnoreCase));
        }

        // 4. SSRF Firewall: block http://, non-allowlisted host, and 169.254.169.254 DNS target
        (await client.SendAsync(WithBearer(HttpMethod.Put, "/api/v1/api-webhooks/webhook", adminToken, new
        {
            endpointUrl = "http://hooks.abb.com/insecure",
            events = AliasSwitchEvents
        }))).StatusCode.ShouldBe(HttpStatusCode.BadRequest);

        (await client.SendAsync(WithBearer(HttpMethod.Put, "/api/v1/api-webhooks/webhook", adminToken, new
        {
            endpointUrl = "https://evil-attacker.example.com/hook",
            events = AliasSwitchEvents
        }))).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        (await client.SendAsync(WithBearer(HttpMethod.Put, "/api/v1/api-webhooks/webhook", adminToken, new
        {
            endpointUrl = "https://metadata.abb.com/latest/meta-data",
            events = AliasSwitchEvents
        }))).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        // 5. Save valid allowlisted HTTPS webhook & send signed test ping
        (await client.SendAsync(WithBearer(HttpMethod.Put, "/api/v1/api-webhooks/webhook", adminToken, new
        {
            endpointUrl = "https://hooks.abb.com/contentdesk/events",
            events = FullWebhookEvents
        }))).StatusCode.ShouldBe(HttpStatusCode.OK);

        var pingRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/api-webhooks/webhook/ping", adminToken, new { }));
        pingRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var pingJson = JsonNode.Parse(await pingRes.Content.ReadAsStringAsync())!;
        pingJson["statusCode"]!.GetValue<int>().ShouldBe(200);
        pingJson["signaturePreview"]!.GetValue<string>().ShouldStartWith("X-ContentDesk-Signature: t=");

        handler.CapturedRequests.Count.ShouldBeGreaterThanOrEqualTo(1);
        handler.CapturedRequests[^1].SignatureHeader.ShouldStartWith("t=");
        handler.CapturedRequests[^1].Body.ShouldContain("webhook.test_ping");
    }
}
