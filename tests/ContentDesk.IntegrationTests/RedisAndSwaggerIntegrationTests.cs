namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed partial class RedisAndSwaggerIntegrationTests(
    SqlServer2025Fixture databaseFixture,
    RedisFixture redisFixture)
    : IntegrationTestBase(databaseFixture), IClassFixture<RedisFixture>
{
    private sealed record SampleL2Payload(string Label, int Count, string[] Tags);

    private WebApplicationFactory<Program> CreateRedisFactory(
        string environment = "Development",
        IChatClient? fakeLlm = null)
    {
        var csb = new SqlConnectionStringBuilder(DatabaseConnectionString)
        {
            InitialCatalog = "ContentDeskDb"
        };

        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment(environment);
            builder.UseSetting("ConnectionStrings:ContentDeskDb", csb.ConnectionString);
            builder.UseSetting("ConnectionStrings:redis", $"{redisFixture.ConnectionString},allowAdmin=true");
            builder.UseSetting("Jwt:SigningKey", "IntegrationTestSigningKey_AtLeast32CharactersLong_2026!");
            builder.UseSetting("DevSeed:DefaultPassword", DevSeedPassword);

            if (fakeLlm is not null)
            {
                builder.ConfigureServices(services =>
                {
                    services.RemoveAll<IChatClient>();
                    services.AddSingleton(fakeLlm);
                });
            }
        });
    }

    [Fact]
    public async Task HybridCache_L1AndRedisL2_Should_PersistInRedis_ReadOnL1Miss_And_EvictByTag()
    {
        var cacheKey = $"m8:l2:roundtrip:{Guid.NewGuid():N}";
        var cacheTag = $"m8:tag:{Guid.NewGuid():N}";
        var factoryCalls = 0;

        await using var factoryOne = CreateRedisFactory();
        await using var factoryTwo = CreateRedisFactory();

        using (var scopeOne = factoryOne.Services.CreateScope())
        {
            var hybridCacheOne = scopeOne.ServiceProvider.GetRequiredService<HybridCache>();
            var multiplexer = scopeOne.ServiceProvider.GetRequiredService<IConnectionMultiplexer>();

            var created = await hybridCacheOne.GetOrCreateAsync(
                cacheKey,
                _ =>
                {
                    factoryCalls++;
                    return ValueTask.FromResult(new SampleL2Payload("alpha", 42, ["abb", "cms"]));
                },
                tags: [cacheTag]);

            created.Label.ShouldBe("alpha");
            factoryCalls.ShouldBe(1);

            var endpoints = multiplexer.GetEndPoints();
            var server = multiplexer.GetServer(endpoints[0]);
            var redisKeys = server.Keys(pattern: $"*{cacheKey}*").ToArray();
            redisKeys.ShouldNotBeEmpty();

            var fromL2Bypass = await hybridCacheOne.GetOrCreateAsync(
                cacheKey,
                _ =>
                {
                    factoryCalls++;
                    return ValueTask.FromResult(new SampleL2Payload("should-not-run", 0, []));
                },
                new HybridCacheEntryOptions { Flags = HybridCacheEntryFlags.DisableLocalCacheRead },
                tags: [cacheTag]);

            fromL2Bypass.Label.ShouldBe("alpha");
            fromL2Bypass.Count.ShouldBe(42);
            fromL2Bypass.Tags.ShouldBe(["abb", "cms"]);
            factoryCalls.ShouldBe(1);
        }

        using (var scopeTwo = factoryTwo.Services.CreateScope())
        {
            var hybridCacheTwo = scopeTwo.ServiceProvider.GetRequiredService<HybridCache>();
            var fromSecondHost = await hybridCacheTwo.GetOrCreateAsync(
                cacheKey,
                _ =>
                {
                    factoryCalls++;
                    return ValueTask.FromResult(new SampleL2Payload("should-not-run-either", -1, []));
                },
                tags: [cacheTag]);

            fromSecondHost.Label.ShouldBe("alpha");
            fromSecondHost.Count.ShouldBe(42);
            factoryCalls.ShouldBe(1);

            await hybridCacheTwo.RemoveByTagAsync(cacheTag);

            // Verify factoryTwo's L1 + tag-based invalidation immediately forces reload
            var reloadedOnTwo = await hybridCacheTwo.GetOrCreateAsync(
                cacheKey,
                _ =>
                {
                    factoryCalls++;
                    return ValueTask.FromResult(new SampleL2Payload("reloaded", 99, ["evicted"]));
                },
                tags: [cacheTag]);

            reloadedOnTwo.Label.ShouldBe("reloaded");
            factoryCalls.ShouldBe(2);

            // Explicit RemoveAsync removes the key from Redis L2 immediately for all replicas
            await hybridCacheTwo.RemoveAsync(cacheKey);
        }

        // A fresh host instance (empty L1) sees the L2 eviction and reloads via factory
        await using var factoryThree = CreateRedisFactory();
        using (var scopeThree = factoryThree.Services.CreateScope())
        {
            var hybridCacheThree = scopeThree.ServiceProvider.GetRequiredService<HybridCache>();
            var reloadedOnThree = await hybridCacheThree.GetOrCreateAsync(
                cacheKey,
                _ =>
                {
                    factoryCalls++;
                    return ValueTask.FromResult(new SampleL2Payload("reloaded-after-remove", 100, ["evicted"]));
                },
                tags: [cacheTag]);

            reloadedOnThree.Label.ShouldBe("reloaded-after-remove");
            factoryCalls.ShouldBe(3);
        }
    }
}
