namespace ContentDesk.IntegrationTests;

public sealed partial class LocalizationAiIntegrationTests
{
    private static readonly string[] TargetLocalesDe = ["de-DE"];

    [Fact]
    public async Task BatchAi_Should_ReuseExactTm_RunOneRepairRetryAtTemp0_And_SyncUnifiedLqaAndPreflight()
    {
        var fakeLlm = new FakeLlmChatClient();
        await using var factory = CreateFactoryWithFakeLlm(fakeLlm);
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
        var (reviewerToken, _, _) = await SignInAsync(client, "fyodor.dostoevsky@in.abb.com");
        var (devToken, _, _) = await SignInAsync(client, "john.doe@in.abb.com");

        (await client.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/lqa/queue", devToken))).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        var envName = $"m7ai-{Guid.NewGuid():N}"[..14];
        var cloneRes = await client.SendAsync(WithBearer(HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments", adminToken,
            new { newName = envName, copyContent = true, sourceEnvironmentId = M5SeedIds.EnvZeldaStageId }));
        cloneRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var testEnvId = JsonNode.Parse(await cloneRes.Content.ReadAsStringAsync())!["environment"]!["id"]!.GetValue<string>();

        var ctrs = JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{testEnvId}/containers", adminToken))).Content.ReadAsStringAsync())!.AsArray();
        var ctrId = ctrs.First(c => c!["slug"]!.GetValue<string>() == "drive-sizing-wizard")!["id"]!.GetValue<string>();

        var staticTextsUrl = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{testEnvId}/containers/{ctrId}/static-texts";
        var tmKeyPath = $"m7.tm.{Guid.NewGuid():N}"[..16];
        var tmKeyRes = await client.SendAsync(WithBearer(HttpMethod.Post, staticTextsUrl, adminToken, new
        {
            keyPath = tmKeyPath,
            enUsValue = "Export {count} drive items to BOM sheet.",
            maxLength = 100
        }));
        var tmKeyId = JsonNode.Parse(await tmKeyRes.Content.ReadAsStringAsync())!["key"]!["id"]!.GetValue<string>();

        var freshKeyPath = $"m7.ai.{Guid.NewGuid():N}"[..16];
        var freshKeyRes = await client.SendAsync(WithBearer(HttpMethod.Post, staticTextsUrl, adminToken, new
        {
            keyPath = freshKeyPath,
            enUsValue = "Flux λ = 2π · {inertia}",
            maxLength = 100
        }));
        var freshKeyId = JsonNode.Parse(await freshKeyRes.Content.ReadAsStringAsync())!["key"]!["id"]!.GetValue<string>();

        var batchRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/ai/translate/batch", adminToken, new
        {
            projectId = M5SeedIds.ProjectZeldaId,
            envId = Guid.Parse(testEnvId),
            containerId = Guid.Parse(ctrId),
            keyIds = new[] { Guid.Parse(tmKeyId), Guid.Parse(freshKeyId) },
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
            if (jobState is "completed" or "failed") break;
            await Task.Delay(100);
        }

        jobState.ShouldBe("completed");
        fakeLlm.RequestedKeys.ShouldContain(freshKeyPath);
        fakeLlm.ModeHistory.ShouldContain("REPAIR_MASKED_TOKENS_STRICT");
        fakeLlm.Temperatures.ShouldContain(0f);

        var detailJson = JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, $"{staticTextsUrl}/{freshKeyId}", adminToken))).Content.ReadAsStringAsync())!;
        detailJson["key"]!["translations"]!["de-DE"]!["status"]!.GetValue<string>().ShouldBe("ai_draft");

        var preflightUrl = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/production-alias/preflight?targetEnvironmentId={testEnvId}";
        JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, preflightUrl, adminToken))).Content.ReadAsStringAsync())!["isReady"]!.GetValue<bool>().ShouldBeFalse();

        var lqaQueueJson = JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/lqa/queue", reviewerToken))).Content.ReadAsStringAsync())!;
        var dashJson = JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/dashboard/summary", reviewerToken))).Content.ReadAsStringAsync())!;
        var queuePending = lqaQueueJson["summary"]!["pendingCount"]!.GetValue<int>();
        var dashPending = dashJson["ruleQaFlagsCount"]!.GetValue<int>() + dashJson["aiDraftsCount"]!.GetValue<int>();
        queuePending.ShouldBe(dashPending);

        var adminLqaQueueJson = JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/lqa/queue", adminToken))).Content.ReadAsStringAsync())!;
        var queueItems = adminLqaQueueJson["items"]!.AsArray();
        var tmValId = queueItems.First(i => i!["keyPath"]!.GetValue<string>() == tmKeyPath && i["environmentId"]!.GetValue<string>() == testEnvId)!["id"]!.GetValue<string>();
        var freshValId = queueItems.First(i => i!["keyPath"]!.GetValue<string>() == freshKeyPath && i["environmentId"]!.GetValue<string>() == testEnvId)!["id"]!.GetValue<string>();

        (await client.SendAsync(WithBearer(HttpMethod.Post, $"/api/v1/lqa/queue/{tmValId}/approve", adminToken, new { }))).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await client.SendAsync(WithBearer(HttpMethod.Post, $"/api/v1/lqa/queue/{freshValId}/approve", adminToken, new { }))).StatusCode.ShouldBe(HttpStatusCode.OK);

        JsonNode.Parse(await (await client.SendAsync(WithBearer(HttpMethod.Get, preflightUrl, adminToken))).Content.ReadAsStringAsync())!["isReady"]!.GetValue<bool>().ShouldBeTrue();
    }
}
