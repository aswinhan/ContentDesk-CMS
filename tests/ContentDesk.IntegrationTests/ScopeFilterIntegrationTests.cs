namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class ScopeFilterIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    [Fact]
    public async Task NamedQueryFilters_Should_IsolateDeveloperScope_And_SelectivelyBypassSoftDeletion()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (devToken, _, _) = await SignInAsync(client, "john.doe@in.abb.com");

        // Developer sees ONLY Zelda dev environment (not stage or prod)
        using var envsReq = WithBearer(HttpMethod.Get, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments", devToken);
        var envsRes = await client.SendAsync(envsReq);
        envsRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var envs = JsonNode.Parse(await envsRes.Content.ReadAsStringAsync())!.AsArray();
        envs.Count.ShouldBe(1);
        envs[0]!["name"]!.GetValue<string>().ShouldBe("dev");

        // Developer blocked from unassigned Servo project
        using var servoReq = WithBearer(HttpMethod.Get, $"/api/v1/projects/{M5SeedIds.ProjectServoId:D}/environments", devToken);
        (await client.SendAsync(servoReq)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        // Developer blocked from environment cloning per updated AGENTS.md delta
        using var cloneReq = WithBearer(HttpMethod.Post, $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/environments/clone", devToken, new
        {
            newName = "dev-forbidden",
            copyContent = false
        });
        (await client.SendAsync(cloneReq)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        // Developer Audit events strictly exclude System/RBAC & non-assigned Prod environments
        using var auditReq = WithBearer(HttpMethod.Get, "/api/v1/audit/events", devToken);
        var auditRes = await client.SendAsync(auditReq);
        auditRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var auditPayload = JsonNode.Parse(await auditRes.Content.ReadAsStringAsync())!;
        var items = auditPayload["items"]!.AsArray();
        items.ShouldNotContain(item => item!["environmentName"]!.GetValue<string>() == "prod-v2");
        items.ShouldNotContain(item => item!["actorType"]!.GetValue<string>() == "System");

        // Verify selective SoftDeletion bypass preserves EnvironmentScope on WorkspaceDbContext
        await using var scope = factory.Services.CreateAsyncScope();
        var userCtx = new TestScopedUserContext(
            new HashSet<Guid> { M5SeedIds.ProjectZeldaId },
            new HashSet<Guid> { M5SeedIds.EnvZeldaDevId });

        var dbOptions = scope.ServiceProvider.GetRequiredService<DbContextOptions<WorkspaceDbContext>>();
        await using var scopedDb = new WorkspaceDbContext(dbOptions, userCtx);

        var deletedDevContainer = Container.Create(Guid.NewGuid(), M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaDevId, $"soft-del-{Guid.NewGuid():N}"[..16], "Deleted dev");
        deletedDevContainer.IsDeleted = true;
        scopedDb.Containers.Add(deletedDevContainer);
        await scopedDb.SaveChangesAsync();

        var normalVisible = await scopedDb.Containers.AsNoTracking().AnyAsync(c => c.Id == deletedDevContainer.Id);
        normalVisible.ShouldBeFalse();

        var softBypass = await scopedDb.Containers
            .IgnoreQueryFilters([nameof(QueryFilterName.SoftDeletion)])
            .AsNoTracking()
            .ToListAsync();

        softBypass.ShouldContain(c => c.Id == deletedDevContainer.Id);
        softBypass.ShouldNotContain(c => c.EnvironmentId == M5SeedIds.EnvZeldaStageId);
    }

    private sealed class TestScopedUserContext(
        IReadOnlySet<Guid> projectIds,
        IReadOnlySet<Guid> environmentIds) : ICurrentUserContext
    {
        public Guid? UserId => M5SeedIds.UserJohnId;
        public string? Email => "john.doe@in.abb.com";
        public string? RoleCode => Modules.Common.Domain.Security.RoleCode.Developer;
        public bool IsAuthenticated => true;
        public bool IsAdmin => false;
        public string? CorrelationId => "test-corr";
        public IReadOnlySet<string> Permissions => new HashSet<string>();
        public IReadOnlySet<Guid> AccessibleProjectIds => projectIds;
        public IReadOnlySet<Guid> AccessibleEnvironmentIds => environmentIds;
        public bool HasPermission(string permissionKey) => false;
        public bool HasScopeAccess(Guid? projectId, Guid? environmentId) => true;
    }
}