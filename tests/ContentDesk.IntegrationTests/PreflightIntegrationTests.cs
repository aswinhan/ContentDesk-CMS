namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class PreflightIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    [Fact]
    public async Task RealPreflightGate_Should_BlockOnRuleQaError_AndPassOnceFixed()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");

        // Clone Zelda Stage into a dedicated preflight-test env
        var envName = $"pf-{Guid.NewGuid():N}"[..12];
        using var cloneReq = WithBearer(HttpMethod.Post, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments", adminToken, new
        {
            newName = envName,
            copyContent = true,
            sourceEnvironmentId = M5SeedIds.EnvZeldaStageId
        });
        var cloneRes = await client.SendAsync(cloneReq);
        cloneRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var testEnvId = JsonNode.Parse(await cloneRes.Content.ReadAsStringAsync())!["environment"]!["id"]!.GetValue<string>();

        using var ctrsReq = WithBearer(HttpMethod.Get, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{testEnvId}/containers", adminToken);
        var ctrs = JsonNode.Parse(await (await client.SendAsync(ctrsReq)).Content.ReadAsStringAsync())!.AsArray();
        var ctrId = ctrs[0]!["id"]!.GetValue<string>();

        // Create key with blocking Rule QA error (missing λ in de-DE)
        var staticTextsUrl = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{testEnvId}/containers/{ctrId}/static-texts";
        using var badKeyReq = WithBearer(HttpMethod.Post, staticTextsUrl, adminToken, new
        {
            keyPath = "preflight.qa.block_test",
            enUsValue = "Flux λ = 2π · {inertia}",
            maxLength = 75,
            translations = new Dictionary<string, object>
            {
                ["de-DE"] = new { locale = "de-DE", value = "Fluss lambda = 2pi · {inertia}", status = "needs_review" }
            }
        });
        var badKeyRes = await client.SendAsync(badKeyReq);
        badKeyRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var badKeyId = JsonNode.Parse(await badKeyRes.Content.ReadAsStringAsync())!["key"]!["id"]!.GetValue<string>();

        // Pre-flight must block!
        var preflightUrl = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/production-alias/preflight?targetEnvironmentId={testEnvId}";
        var pfBlockedJson = JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, preflightUrl, adminToken))).Content.ReadAsStringAsync())!;
        pfBlockedJson["isReady"]!.GetValue<bool>().ShouldBeFalse();

        // Fix the de-DE translation -> Pre-flight must pass!
        using var fixReq = WithBearer(HttpMethod.Put, $"{staticTextsUrl}/{badKeyId}", adminToken, new
        {
            keyPath = "preflight.qa.block_test",
            enUsValue = "Flux λ = 2π · {inertia}",
            maxLength = 75,
            translations = new Dictionary<string, object>
            {
                ["de-DE"] = new { locale = "de-DE", value = "Fluss λ = 2π · {inertia}", status = "approved" }
            }
        });
        (await client.SendAsync(fixReq)).StatusCode.ShouldBe(HttpStatusCode.OK);

        var pfReadyJson = JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, preflightUrl, adminToken))).Content.ReadAsStringAsync())!;
        pfReadyJson["isReady"]!.GetValue<bool>().ShouldBeTrue();
    }
}
