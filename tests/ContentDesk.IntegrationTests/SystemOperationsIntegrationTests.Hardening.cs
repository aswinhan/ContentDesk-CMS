namespace ContentDesk.IntegrationTests;

public sealed partial class SystemOperationsIntegrationTests
{
    [Fact]
    public async Task ProductionHardening_Should_EmitSecurityHeaders_HealthyProbes_And_EnforceRateLimit429()
    {
        var hostDir = Path.Combine(Path.GetTempPath(), $"cd-m8-sec-{Guid.NewGuid():N}");
        Directory.CreateDirectory(hostDir);
        try
        {
            await using var factory = CreateM8Factory(
                hostDir,
                extraOverrides: new Dictionary<string, string?>
                {
                    ["RateLimiting:Auth:PermitLimit"] = "2",
                    ["RateLimiting:Auth:WindowSeconds"] = "60"
                });
            using var client = CreateHttpsClient(factory);

            var liveRes = await client.GetAsync("/health/live");
            liveRes.StatusCode.ShouldBe(HttpStatusCode.OK);

            var readyRes = await client.GetAsync("/health/ready");
            readyRes.StatusCode.ShouldBe(HttpStatusCode.OK);

            readyRes.Headers.TryGetValues("X-Frame-Options", out var xfo).ShouldBeTrue();
            xfo.ShouldContain("DENY");
            readyRes.Headers.TryGetValues("X-Content-Type-Options", out var xcto).ShouldBeTrue();
            xcto.ShouldContain("nosniff");
            readyRes.Headers.TryGetValues("Referrer-Policy", out var rp).ShouldBeTrue();
            rp.ShouldContain("strict-origin-when-cross-origin");

            var uniqueEmail = $"ratelimit.{Guid.NewGuid():N}@in.abb.com";
            for (var attempt = 0; attempt < 2; attempt++)
            {
                var attemptRes = await client.PostAsJsonAsync("/api/v1/auth/signin", new
                {
                    email = uniqueEmail,
                    password = "WrongPassword123!",
                    rememberMe = false
                });
                attemptRes.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
            }

            var throttledRes = await client.PostAsJsonAsync("/api/v1/auth/signin", new
            {
                email = uniqueEmail,
                password = "WrongPassword123!",
                rememberMe = false
            });
            throttledRes.StatusCode.ShouldBe(HttpStatusCode.TooManyRequests);
            var throttledJson = JsonNode.Parse(await throttledRes.Content.ReadAsStringAsync())!;
            throttledJson["status"]!.GetValue<int>().ShouldBe(429);
            throttledJson["code"]!.GetValue<string>().ShouldBe("RateLimit.Exceeded");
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