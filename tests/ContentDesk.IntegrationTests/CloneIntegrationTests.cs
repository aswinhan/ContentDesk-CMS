namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class CloneIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    [Fact]
    public async Task SqlBulkCopy_CloneEnvironment_And_EmptyEnvironment_ShouldCopyOrIsolateCatalogContent()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");

        // Empty env -> 0 keys, 0 SVGs
        var emptyName = $"empty-{Guid.NewGuid():N}"[..14];
        using var emptyReq = WithBearer(HttpMethod.Post, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments", adminToken, new
        {
            newName = emptyName,
            copyContent = false
        });
        var emptyRes = await client.SendAsync(emptyReq);
        emptyRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var emptyEnv = JsonNode.Parse(await emptyRes.Content.ReadAsStringAsync())!["environment"]!;
        emptyEnv["keyCount"]!.GetValue<int>().ShouldBe(0);
        emptyEnv["svgCount"]!.GetValue<int>().ShouldBe(0);

        // Cloned env from Zelda Stage -> copies all StaticText keys, values, revisions & inline SVGs via SqlBulkCopy
        var cloneName = $"bulk-{Guid.NewGuid():N}"[..14];
        using var cloneReq = WithBearer(HttpMethod.Post, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments", adminToken, new
        {
            newName = cloneName,
            copyContent = true,
            sourceEnvironmentId = M5SeedIds.EnvZeldaStageId
        });
        var cloneRes = await client.SendAsync(cloneReq);
        cloneRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var cloneEnv = JsonNode.Parse(await cloneRes.Content.ReadAsStringAsync())!["environment"]!;
        var clonedEnvId = cloneEnv["id"]!.GetValue<string>();
        cloneEnv["keyCount"]!.GetValue<int>().ShouldBeGreaterThanOrEqualTo(4);
        cloneEnv["svgCount"]!.GetValue<int>().ShouldBeGreaterThanOrEqualTo(2);

        // Verify cloned containers have copied StaticText & SVGs
        using var ctrsReq = WithBearer(HttpMethod.Get, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{clonedEnvId}/containers", adminToken);
        var ctrsRes = await client.SendAsync(ctrsReq);
        ctrsRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var ctrs = JsonNode.Parse(await ctrsRes.Content.ReadAsStringAsync())!.AsArray();
        ctrs.Any(c => c!["staticTextCount"]!.GetValue<int>() >= 4).ShouldBeTrue();
        ctrs.Any(c => c!["svgCount"]!.GetValue<int>() >= 2).ShouldBeTrue();
    }
}
