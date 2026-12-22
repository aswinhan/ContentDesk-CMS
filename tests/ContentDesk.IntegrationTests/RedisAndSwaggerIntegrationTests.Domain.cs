namespace ContentDesk.IntegrationTests;

public sealed partial class RedisAndSwaggerIntegrationTests
{
    [Fact]
    public async Task AllCachedDomainPaths_UnderRealRedisL2_Should_SerializeAndDeserializeWithoutExceptions()
    {
        var fakeLlm = new FakeLlmChatClient();
        await using var factoryOne = CreateRedisFactory(fakeLlm: fakeLlm);
        await using var factoryTwo = CreateRedisFactory(fakeLlm: fakeLlm);

        using var clientOne = CreateHttpsClient(factoryOne);
        using var clientTwo = CreateHttpsClient(factoryTwo);

        // 1. RBAC (HybridCacheUserSecurityResolver -> CachedUserSecurityRecord -> UserSecuritySnapshot)
        var (adminToken, _, _) = await SignInAsync(clientOne, "aswin.rajan@in.abb.com");
        var projectsOnTwo = await clientTwo.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/projects", adminToken));
        projectsOnTwo.StatusCode.ShouldBe(HttpStatusCode.OK);

        // 2. Central AI Provider Config (CentralAiClientFactory -> CachedProviderConfig)
        var aiGetOne = await clientOne.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/admin/ai-provider", adminToken));
        aiGetOne.StatusCode.ShouldBe(HttpStatusCode.OK);
        var aiTestTwo = await clientTwo.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/admin/ai-provider/test", adminToken, new { }));
        aiTestTwo.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonNode.Parse(await aiTestTwo.Content.ReadAsStringAsync())!["ok"]!.GetValue<bool>().ShouldBeTrue();

        // 3. Glossary + Aho-Corasick matcher (GlossaryCacheService -> GlossaryRuleSpec[] in L2, trie compiled in memory)
        var uniqueTerm = $"RedisTerm-{Guid.NewGuid():N}"[..18];
        var createGlossaryRes = await clientOne.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/glossary", adminToken, new
        {
            term = uniqueTerm,
            ruleType = "non_translatable",
            scope = M5SeedIds.ProjectZeldaId.ToString("D"),
            equivalents = new Dictionary<string, string>(),
            domain = "Drives"
        }));
        createGlossaryRes.StatusCode.ShouldBe(HttpStatusCode.Created);

        var envName = $"m8l2-{Guid.NewGuid():N}"[..14];
        var cloneRes = await clientOne.SendAsync(WithBearer(HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments", adminToken,
            new { newName = envName, copyContent = false }));
        cloneRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var envId = JsonNode.Parse(await cloneRes.Content.ReadAsStringAsync())!["environment"]!["id"]!.GetValue<string>();

        var ctrRes = await clientOne.SendAsync(WithBearer(HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{envId}/containers", adminToken,
            new { name = $"Redis L2 {Guid.NewGuid():N}"[..16], description = "L2 test container" }));
        ctrRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var ctrId = JsonNode.Parse(await ctrRes.Content.ReadAsStringAsync())!["id"]!.GetValue<string>();

        var keyResOne = await clientOne.SendAsync(WithBearer(HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{envId}/containers/{ctrId}/static-texts", adminToken,
            new { keyPath = $"m8.l2.one.{Guid.NewGuid():N}"[..18], enUsValue = $"Check {uniqueTerm} motor status", maxLength = 100 }));
        keyResOne.StatusCode.ShouldBe(HttpStatusCode.Created);
        var keyIdOne = JsonNode.Parse(await keyResOne.Content.ReadAsStringAsync())!["key"]!["id"]!.GetValue<string>();

        var keyResTwo = await clientTwo.SendAsync(WithBearer(HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{envId}/containers/{ctrId}/static-texts", adminToken,
            new { keyPath = $"m8.l2.two.{Guid.NewGuid():N}"[..18], enUsValue = $"Verify {uniqueTerm} torque limit", maxLength = 100 }));
        keyResTwo.StatusCode.ShouldBe(HttpStatusCode.Created);
        var keyIdTwo = JsonNode.Parse(await keyResTwo.Content.ReadAsStringAsync())!["key"]!["id"]!.GetValue<string>();

        await RunAiTranslateBatchAsync(clientOne, adminToken, Guid.Parse(envId), Guid.Parse(ctrId), Guid.Parse(keyIdOne));
        await RunAiTranslateBatchAsync(clientTwo, adminToken, Guid.Parse(envId), Guid.Parse(ctrId), Guid.Parse(keyIdTwo));

        // 4. Delivery API (ApiTokenAuthService + WorkspacePublicApiService prod alias + DeliveryEndpointService snapshot)
        var provRes = await clientOne.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/api-webhooks/tokens", adminToken, new
        {
            name = $"M8 Redis Token {Guid.NewGuid():N}"[..24],
            projectId = M5SeedIds.ProjectZeldaId,
            scopeType = "production_alias",
            accessMode = "Read-Only"
        }));
        provRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var provJson = JsonNode.Parse(await provRes.Content.ReadAsStringAsync())!;
        var tokenId = provJson["token"]!["id"]!.GetValue<string>();
        var plainTextToken = provJson["plainTextToken"]!.GetValue<string>();

        const string deliveryUrl = "/api/v1/delivery/projects/zelda/env/production/containers/drive-sizing-wizard?locale=ja-JP&format=detailed";
        var deliveryOne = await clientOne.SendAsync(WithBearer(HttpMethod.Get, deliveryUrl, plainTextToken));
        deliveryOne.StatusCode.ShouldBe(HttpStatusCode.OK);

        var deliveryTwo = await clientTwo.SendAsync(WithBearer(HttpMethod.Get, deliveryUrl, plainTextToken));
        deliveryTwo.StatusCode.ShouldBe(HttpStatusCode.OK);
        var deliveryTwoJson = JsonNode.Parse(await deliveryTwo.Content.ReadAsStringAsync())!;
        deliveryTwoJson["meta"]!["resolvedEnvironment"]!.GetValue<string>().ShouldBe("prod-v2");
        deliveryTwoJson["staticText"]!["wizard.header.primary_cta"]!["resolvedLocale"]!.GetValue<string>().ShouldBe("en-US");

        var revokeRes = await clientOne.SendAsync(WithBearer(HttpMethod.Delete, $"/api/v1/api-webhooks/tokens/{tokenId}", adminToken));
        revokeRes.StatusCode.ShouldBe(HttpStatusCode.NoContent);

        // Revoking on factoryOne immediately invalidates factoryOne's L1 + Redis L2
        var deliveryOneAfterRevoke = await clientOne.SendAsync(WithBearer(HttpMethod.Get, deliveryUrl, plainTextToken));
        deliveryOneAfterRevoke.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);

        // And a fresh host instance (empty L1) reading Redis L2 immediately sees the revocation -> 401
        await using var factoryThree = CreateRedisFactory(fakeLlm: fakeLlm);
        using var clientThree = CreateHttpsClient(factoryThree);
        var deliveryThreeAfterRevoke = await clientThree.SendAsync(WithBearer(HttpMethod.Get, deliveryUrl, plainTextToken));
        deliveryThreeAfterRevoke.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    private static readonly string[] TargetLocalesDe = ["de-DE"];

    private static async Task RunAiTranslateBatchAsync(
        HttpClient client,
        string adminToken,
        Guid envId,
        Guid containerId,
        Guid keyId)
    {
        var batchRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/ai/translate/batch", adminToken, new
        {
            projectId = M5SeedIds.ProjectZeldaId,
            envId,
            containerId,
            keyIds = new[] { keyId },
            targetLocales = TargetLocalesDe,
            tone = "technical",
            overwriteExisting = false
        }));
        batchRes.StatusCode.ShouldBe(HttpStatusCode.Accepted);
        var jobId = JsonNode.Parse(await batchRes.Content.ReadAsStringAsync())!["jobId"]!.GetValue<string>();

        var jobState = string.Empty;
        for (var attempt = 0; attempt < 50; attempt++)
        {
            var jobJson = JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, $"/api/v1/jobs/{jobId}", adminToken))).Content.ReadAsStringAsync())!;
            jobState = jobJson["status"]!.GetValue<string>();
            if (jobState is "completed" or "failed")
            {
                break;
            }

            await Task.Delay(100);
        }

        jobState.ShouldBe("completed");
    }
}
