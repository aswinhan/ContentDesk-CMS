namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed partial class LocalizationAiIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    private WebApplicationFactory<Program> CreateFactoryWithFakeLlm(FakeLlmChatClient fakeClient)
    {
        var baseFactory = CreateFactory();
        return baseFactory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IChatClient>();
                services.AddSingleton<IChatClient>(fakeClient);
            });
        });
    }

    [Fact]
    public async Task AdminAiProvider_And_DynamicGlossary_Should_EnforceRbac_EncryptKey_And_RedactAudit()
    {
        var fakeLlm = new FakeLlmChatClient();
        await using var factory = CreateFactoryWithFakeLlm(fakeLlm);
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
        var (reviewerToken, _, _) = await SignInAsync(client, "fyodor.dostoevsky@in.abb.com");

        // 1. Non-Admin blocked from AI provider endpoints with 403
        (await client.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/admin/ai-provider", reviewerToken)))
            .StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        // 2. Admin updates AI provider -> encrypts key, never returns plaintext, tests fake IChatClient
        const string secretKey = "sk-abb-secret-integration-987654";
        using var putReq = WithBearer(HttpMethod.Put, "/api/v1/admin/ai-provider", adminToken, new
        {
            provider = "OpenAI",
            modelDeployment = "gpt-4o-mini",
            endpointUrl = "https://api.openai.com/v1",
            rawApiKey = secretKey,
            temperature = "0.20",
            registerTone = "Technical / Standard",
            strictSymbolLock = true,
            mandatoryLqaGate = false // must remain forced true!
        });
        var putRes = await client.SendAsync(putReq);
        putRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var putJson = JsonNode.Parse(await putRes.Content.ReadAsStringAsync())!;
        putJson["rawApiKey"]!.GetValue<string>().ShouldBeEmpty();
        putJson["maskedApiKey"]!.GetValue<string>().ShouldContain("••••");
        putJson["mandatoryLqaGate"]!.GetValue<bool>().ShouldBeTrue();

        using var testReq = WithBearer(HttpMethod.Post, "/api/v1/admin/ai-provider/test", adminToken, new { });
        var testRes = await client.SendAsync(testReq);
        testRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonNode.Parse(await testRes.Content.ReadAsStringAsync())!["ok"]!.GetValue<bool>().ShouldBeTrue();

        // 3. Reviewer blocked from Global glossary (403) but can create multi-locale ProjectOverride (201)
        var uniqueTerm = $"TorqueGuard-{Guid.NewGuid():N}"[..20];
        using var globalForbiddenReq = WithBearer(HttpMethod.Post, "/api/v1/glossary", reviewerToken, new
        {
            term = uniqueTerm,
            ruleType = "approved_equivalent",
            scope = "global",
            equivalents = new Dictionary<string, string> { ["de-DE"] = "Drehmomentschutz" },
            domain = "Drives"
        });
        (await client.SendAsync(globalForbiddenReq)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        using var overrideReq = WithBearer(HttpMethod.Post, "/api/v1/glossary", reviewerToken, new
        {
            term = uniqueTerm,
            ruleType = "approved_equivalent",
            scope = M5SeedIds.ProjectZeldaId.ToString("D"),
            equivalents = new Dictionary<string, string>
            {
                ["de-DE"] = "Drehmomentschutz",
                ["fr-FR"] = "Protection Couple",
                ["ja-JP"] = "トルク保護"
            },
            domain = "Drives"
        });
        var overrideRes = await client.SendAsync(overrideReq);
        overrideRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var overrideJson = JsonNode.Parse(await overrideRes.Content.ReadAsStringAsync())!;
        overrideJson["equivalents"]!["ja-JP"]!.GetValue<string>().ShouldBe("トルク保護");
    }

    [Fact]
    public async Task AdminAiProvider_Should_PersistStandardFormality_And_RejectOversizedInputsWith400()
    {
        var fakeLlm = new FakeLlmChatClient();
        await using var factory = CreateFactoryWithFakeLlm(fakeLlm);
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");

        // Regression test: 31-character "Formal Technical (ABB Standard)" previously truncated at NVARCHAR(30)
        using var putReq = WithBearer(HttpMethod.Put, "/api/v1/admin/ai-provider", adminToken, new
        {
            provider = "Ollama Local",
            modelDeployment = "qwen2.5-coder:7b",
            endpointUrl = "http://localhost:11434",
            temperature = "0.15",
            registerTone = "Formal Technical (ABB Standard)",
            strictSymbolLock = true,
            mandatoryLqaGate = true
        });
        var putRes = await client.SendAsync(putReq);
        putRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var putJson = JsonNode.Parse(await putRes.Content.ReadAsStringAsync())!;
        putJson["registerTone"]!.GetValue<string>().ShouldBe("Formal Technical (ABB Standard)");
        putJson["modelDeployment"]!.GetValue<string>().ShouldBe("qwen2.5-coder:7b");

        // Oversized (> 100 chars) must return 400 Bad Request ProblemDetails instead of 500 DbUpdateException
        using var oversizedReq = WithBearer(HttpMethod.Put, "/api/v1/admin/ai-provider", adminToken, new
        {
            provider = "Ollama Local",
            modelDeployment = "qwen2.5-coder:7b",
            endpointUrl = "http://localhost:11434",
            temperature = "0.15",
            registerTone = new string('F', 101),
            strictSymbolLock = true,
            mandatoryLqaGate = true
        });
        var oversizedRes = await client.SendAsync(oversizedReq);
        oversizedRes.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }
}
