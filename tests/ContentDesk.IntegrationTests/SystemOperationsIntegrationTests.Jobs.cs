namespace ContentDesk.IntegrationTests;

public sealed partial class SystemOperationsIntegrationTests
{
    [Fact]
    public async Task SqlAsyncJobTracker_Should_PersistJobs_And_EnforceOwnerOrAdminAccess()
    {
        var hostDir = Path.Combine(Path.GetTempPath(), $"cd-m8-jobs-{Guid.NewGuid():N}");
        Directory.CreateDirectory(hostDir);
        try
        {
            await using var factory = CreateM8Factory(hostDir);
            using var client = CreateHttpsClient(factory);

            var tracker = factory.Services.GetRequiredService<IAsyncJobTracker>();
            tracker.GetType().Name.ShouldBe("SqlAsyncJobTracker");

            var rawGuid = Guid.NewGuid();
            var jobId = $"job-batch-ai-{rawGuid:N}";
            await tracker.CreateJobAsync(new AsyncJobCreateRequest(
                jobId,
                "BatchAi",
                "M8 Persistent Job Test",
                "Queued 10 keys...",
                M5SeedIds.UserJohnId,
                M5SeedIds.ProjectZeldaId,
                M5SeedIds.EnvZeldaDevId,
                ["static-text"]));

            await tracker.UpdateProgressAsync(jobId, 55, "Translating de-DE...");
            await tracker.MarkCompletedAsync(jobId, "Completed 10/10 segments.");

            var (johnToken, _, _) = await SignInAsync(client, "john.doe@in.abb.com");
            var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
            var (reviewerToken, _, _) = await SignInAsync(client, "fyodor.dostoevsky@in.abb.com");

            var ownerRes = await client.SendAsync(WithBearer(HttpMethod.Get, $"/api/v1/jobs/{jobId}", johnToken));
            ownerRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            var ownerJson = JsonNode.Parse(await ownerRes.Content.ReadAsStringAsync())!;
            ownerJson["status"]!.GetValue<string>().ShouldBe("completed");
            ownerJson["progress"]!.GetValue<int>().ShouldBe(100);

            var adminRes = await client.SendAsync(WithBearer(HttpMethod.Get, $"/api/v1/jobs/{jobId}", adminToken));
            adminRes.StatusCode.ShouldBe(HttpStatusCode.OK);

            var otherRes = await client.SendAsync(WithBearer(HttpMethod.Get, $"/api/v1/jobs/{jobId}", reviewerToken));
            otherRes.StatusCode.ShouldBe(HttpStatusCode.Forbidden);

            await using var scope = factory.Services.CreateAsyncScope();
            var sysOpsDb = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();
            var entity = await sysOpsDb.BackgroundJobs.AsNoTracking().FirstOrDefaultAsync(j => j.Id == rawGuid);
            entity.ShouldNotBeNull();
            entity.ProgressPercent.ShouldBe((byte)100);
            entity.RequestedByUserId.ShouldBe(M5SeedIds.UserJohnId);
        }
        finally
        {
            if (Directory.Exists(hostDir))
            {
                Directory.Delete(hostDir, recursive: true);
            }
        }
    }
}