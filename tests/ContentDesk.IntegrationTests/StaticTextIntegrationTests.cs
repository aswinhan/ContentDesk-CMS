namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class StaticTextIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    [Fact]
    public async Task StaticText_CiUniqueness_MandatoryEnUs_OutdatedCascade_And_HotfixGuard_ShouldWork()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
        var (devToken, _, _) = await SignInAsync(client, "john.doe@in.abb.com");

        var baseUrl = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaDevId:D}/containers/{M5SeedIds.ContainerZeldaDevDashboardId:D}/static-texts";

        // 1. Missing mandatory en-US returns 400 Validation
        using var emptyEnUsReq = WithBearer(HttpMethod.Post, baseUrl, adminToken, new
        {
            keyPath = "test.missing_enus",
            enUsValue = "   ",
            maxLength = 60
        });
        (await client.SendAsync(emptyEnUsReq)).StatusCode.ShouldBe(HttpStatusCode.BadRequest);

        // 2. Create key + CI uniqueness check (header.title vs HEADER.TITLE -> 409 Conflict)
        var uniqueKey = $"header.title.{Guid.NewGuid():N}"[..24];
        using var createReq = WithBearer(HttpMethod.Post, baseUrl, adminToken, new
        {
            keyPath = uniqueKey,
            enUsValue = "Drive Title {count}",
            maxLength = 60,
            translations = new Dictionary<string, object>
            {
                ["de-DE"] = new { locale = "de-DE", value = "Antriebstitel {count}", status = "published" }
            }
        });
        var createRes = await client.SendAsync(createReq);
        createRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var createdId = JsonNode.Parse(await createRes.Content.ReadAsStringAsync())!["key"]!["id"]!.GetValue<string>();

        using var ciDupReq = WithBearer(HttpMethod.Post, baseUrl, adminToken, new
        {
            keyPath = uniqueKey.ToUpperInvariant(),
            enUsValue = "Duplicate CI",
            maxLength = 60
        });
        (await client.SendAsync(ciDupReq)).StatusCode.ShouldBe(HttpStatusCode.Conflict);

        // 3. Updating en-US flags existing de-DE translation IsOutdated = true
        using var updateEnUsReq = WithBearer(HttpMethod.Put, $"{baseUrl}/{createdId}", adminToken, new
        {
            keyPath = uniqueKey,
            enUsValue = "Updated Drive Title {count}",
            maxLength = 60,
            formatMode = "plain"
        });
        var updateRes = await client.SendAsync(updateEnUsReq);
        updateRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var updatedJson = JsonNode.Parse(await updateRes.Content.ReadAsStringAsync())!;
        updatedJson["key"]!["translations"]!["de-DE"]!["isOutdated"]!.GetValue<bool>().ShouldBeTrue();

        // 4. Live Production Hotfix Guard (GoSelect stage temporarily activated as Active Prod so Developer is in scope)
        using var promoteStageReq = WithBearer(
            HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectGoSelectId:D}/production-alias/switch",
            adminToken,
            new { targetEnvironmentId = M5SeedIds.EnvGoSelectStageId, mandatoryReason = "Test hotfix guard" });
        (await client.SendAsync(promoteStageReq)).StatusCode.ShouldBe(HttpStatusCode.OK);

        try
        {
            var prodContainerUrl = $"/api/v1/projects/{M5SeedIds.ProjectGoSelectId:D}/envs/{M5SeedIds.EnvGoSelectStageId:D}/containers/{M5SeedIds.ContainerGoSelectStageCheckoutId:D}/static-texts";

            // Developer blocked with 403 on Active Production
            using var devHotfixReq = WithBearer(HttpMethod.Post, prodContainerUrl, devToken, new
            {
                keyPath = $"hotfix.blocked.{Guid.NewGuid():N}"[..24],
                enUsValue = "Blocked dev hotfix",
                mandatoryReason = "Dev attempt"
            });
            (await client.SendAsync(devHotfixReq)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

            // Admin without MandatoryReason blocked with 400
            using var missingReasonReq = WithBearer(HttpMethod.Post, prodContainerUrl, adminToken, new
            {
                keyPath = $"hotfix.noreason.{Guid.NewGuid():N}"[..24],
                enUsValue = "Missing reason"
            });
            (await client.SendAsync(missingReasonReq)).StatusCode.ShouldBe(HttpStatusCode.BadRequest);

            // Admin WITH MandatoryReason succeeds -> 201 + audit entry
            var hotfixKey = $"hotfix.ok.{Guid.NewGuid():N}"[..20];
            using var okHotfixReq = WithBearer(HttpMethod.Post, prodContainerUrl, adminToken, new
            {
                keyPath = hotfixKey,
                enUsValue = "Emergency hotfix text",
                mandatoryReason = "INC-9001 urgent fix"
            });
            (await client.SendAsync(okHotfixReq)).StatusCode.ShouldBe(HttpStatusCode.Created);
        }
        finally
        {
            using var restoreReq = WithBearer(
                HttpMethod.Post,
                $"/api/v1/projects/{M5SeedIds.ProjectGoSelectId:D}/production-alias/rollback",
                adminToken,
                new { targetEnvironmentId = M5SeedIds.EnvGoSelectProdV4Id, mandatoryReason = "Restore prod-v4" });
            await client.SendAsync(restoreReq);
        }
    }
}
