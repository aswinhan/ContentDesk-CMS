namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class WorkspaceAndAuditIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    [Fact]
    public async Task Environments_EmptyVsClone_ProdSwitch_Rollback_And_VerifyAuditChain_ShouldWork()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");

        // 1. Empty Environment Creation (copyContent = false)
        var emptyName = $"qa-empty-{Guid.NewGuid():N}"[..16];
        using var emptyReq = WithBearer(HttpMethod.Post, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments", adminToken, new
        {
            newName = emptyName,
            copyContent = false
        });
        var emptyRes = await client.SendAsync(emptyReq);
        emptyRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var emptyJson = JsonNode.Parse(await emptyRes.Content.ReadAsStringAsync())!;
        emptyJson["environment"]!["clonedFrom"]!.GetValue<string>().ShouldBe("Empty Base");
        emptyJson["environment"]!["containerCount"]!.GetValue<int>().ShouldBe(0);

        // 2. Clone Environment (copyContent = true from stage)
        var cloneName = $"qa-clone-{Guid.NewGuid():N}"[..16];
        using var cloneReq = WithBearer(HttpMethod.Post, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments", adminToken, new
        {
            newName = cloneName,
            copyContent = true,
            sourceEnvironmentId = M5SeedIds.EnvZeldaStageId
        });
        var cloneRes = await client.SendAsync(cloneReq);
        cloneRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var cloneJson = JsonNode.Parse(await cloneRes.Content.ReadAsStringAsync())!;
        cloneJson["environment"]!["clonedFrom"]!.GetValue<string>().ShouldBe("Cloned from stage");
        cloneJson["environment"]!["containerCount"]!.GetValue<int>().ShouldBeGreaterThan(0);

        // 3. Pre-Flight + Production Alias Switch + Mandatory Reason Check + Rollback
        using var preflightReq = WithBearer(
            HttpMethod.Get,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/production-alias/preflight?targetEnvironmentId={M5SeedIds.EnvZeldaStageId:D}",
            adminToken);
        var preflightRes = await client.SendAsync(preflightReq);
        preflightRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonNode.Parse(await preflightRes.Content.ReadAsStringAsync())!["isReady"]!.GetValue<bool>().ShouldBeTrue();

        using var badSwitchReq = WithBearer(
            HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/production-alias/switch",
            adminToken,
            new { targetEnvironmentId = M5SeedIds.EnvZeldaStageId, mandatoryReason = "" });
        (await client.SendAsync(badSwitchReq)).StatusCode.ShouldBe(HttpStatusCode.BadRequest);

        using var switchReq = WithBearer(
            HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/production-alias/switch",
            adminToken,
            new { targetEnvironmentId = M5SeedIds.EnvZeldaStageId, mandatoryReason = "Promote stage candidate v2.5" });
        var switchRes = await client.SendAsync(switchReq);
        switchRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonNode.Parse(await switchRes.Content.ReadAsStringAsync())!["isActiveProduction"]!.GetValue<bool>().ShouldBeTrue();

        using var rollbackReq = WithBearer(
            HttpMethod.Post,
            $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/production-alias/rollback",
            adminToken,
            new { targetEnvironmentId = M5SeedIds.EnvZeldaProdV2Id, mandatoryReason = "Restore prod-v2 baseline" });
        (await client.SendAsync(rollbackReq)).StatusCode.ShouldBe(HttpStatusCode.OK);

        // 4. Verify SHA-256 Hash Chain integrity
        using var verifyReq = WithBearer(HttpMethod.Post, "/api/v1/audit/verify-chain", adminToken);
        var verifyRes = await client.SendAsync(verifyReq);
        verifyRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var verifyJson = JsonNode.Parse(await verifyRes.Content.ReadAsStringAsync())!;
        verifyJson["isValid"]!.GetValue<bool>().ShouldBeTrue();
        verifyJson["checkedCount"]!.GetValue<int>().ShouldBeGreaterThanOrEqualTo(5);
        verifyJson["firstTamperedSequenceNumber"].ShouldBeNull();
    }
}