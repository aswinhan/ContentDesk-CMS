namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class AuthIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    [Fact]
    public async Task AuthFlow_SignIn_RefreshRotation_ReplayKillSwitch_And_Logout_ShouldWork()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (accessToken1, cookie1, signInPayload) = await SignInAsync(client, "aswin.rajan@in.abb.com");
        signInPayload["user"]!["roleId"]!.GetValue<string>().ShouldBe("role-admin");

        using var meReq = WithBearer(HttpMethod.Get, "/api/v1/auth/me", accessToken1);
        var meRes = await client.SendAsync(meReq);
        meRes.StatusCode.ShouldBe(HttpStatusCode.OK);

        // Rotate refresh token once
        using var refreshReq1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/refresh");
        refreshReq1.Headers.Add("Cookie", cookie1);
        refreshReq1.Headers.Add("Origin", "https://localhost");
        var refreshRes1 = await client.SendAsync(refreshReq1);
        refreshRes1.StatusCode.ShouldBe(HttpStatusCode.OK);

        var cookie2 = ExtractRefreshCookie(refreshRes1);
        cookie2.ShouldNotBeNullOrWhiteSpace();
        cookie2.ShouldNotBe(cookie1);

        // Allowed Dev Origin from appsettings.Development.json (http://localhost:5173) succeeds; untrusted origin returns 403
        using var forbiddenOriginReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/refresh");
        forbiddenOriginReq.Headers.Add("Cookie", cookie2);
        forbiddenOriginReq.Headers.Add("Origin", "https://evil.example");
        (await client.SendAsync(forbiddenOriginReq)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        using var devOriginReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/refresh");
        devOriginReq.Headers.Add("Cookie", cookie2);
        devOriginReq.Headers.Add("Origin", "http://localhost:5173");
        var devOriginRes = await client.SendAsync(devOriginReq);
        devOriginRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var cookie3 = ExtractRefreshCookie(devOriginRes);
        cookie3.ShouldNotBeNullOrWhiteSpace();

        // Replay stolen cookie1 -> 401 + revokes entire FamilyId
        using var replayReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/refresh");
        replayReq.Headers.Add("Cookie", cookie1);
        var replayRes = await client.SendAsync(replayReq);
        replayRes.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);

        // Subsequent refresh with cookie3 MUST ALSO fail 401 because the entire FamilyId was revoked
        using var refreshReq2 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/refresh");
        refreshReq2.Headers.Add("Cookie", cookie3);
        var refreshRes2 = await client.SendAsync(refreshReq2);
        refreshRes2.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);

        // Logout clears cookie
        using var logoutReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/logout");
        var logoutRes = await client.SendAsync(logoutReq);
        logoutRes.StatusCode.ShouldBe(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task SignUp_Should_DefaultToReadOnlyViewer_WithZeroProjects_And_EnforceDomain()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var badDomainRes = await client.PostAsJsonAsync("/api/v1/auth/signup", new
        {
            fullName = "External User",
            email = "external.user@gmail.com",
            password = "AbbStrong#2026!"
        });
        badDomainRes.StatusCode.ShouldBe(HttpStatusCode.BadRequest);

        var uniqueEmail = $"viewer.{Guid.NewGuid():N}@in.abb.com";
        var signUpRes = await client.PostAsJsonAsync("/api/v1/auth/signup", new
        {
            fullName = "New Viewer",
            email = uniqueEmail,
            password = "AbbStrong#2026!"
        });
        signUpRes.StatusCode.ShouldBe(HttpStatusCode.Created);

        var payload = JsonNode.Parse(await signUpRes.Content.ReadAsStringAsync())!;
        payload["user"]!["roleId"]!.GetValue<string>().ShouldBe("role-viewer");
        payload["user"]!["scopes"]!.AsArray().Count.ShouldBe(0);

        var token = payload["accessToken"]!.GetValue<string>();
        using var projectsReq = WithBearer(HttpMethod.Get, "/api/v1/projects", token);
        var projectsRes = await client.SendAsync(projectsReq);
        projectsRes.StatusCode.ShouldBe(HttpStatusCode.OK);

        var projects = JsonNode.Parse(await projectsRes.Content.ReadAsStringAsync())!.AsArray();
        projects.Count.ShouldBe(0);
    }
}