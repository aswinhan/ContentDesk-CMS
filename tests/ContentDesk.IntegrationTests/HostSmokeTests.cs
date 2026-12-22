namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class HostSmokeTests(SqlServer2025Fixture databaseFixture)
{
    private WebApplicationFactory<Program> CreateFactory() =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:ContentDeskDb"] = databaseFixture.ConnectionString
                });
            });
        });

    [Fact]
    public async Task HealthLive_Should_ReturnOk()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health/live");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task OpenApi_Should_RewriteVersionTo303_And_StripJsonPatchContentType()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/openapi/v1.json");
        response.StatusCode.ShouldBe(HttpStatusCode.OK);

        var json = await response.Content.ReadAsStringAsync();
        json.ShouldNotContain("application/json-patch+json");

        var node = JsonNode.Parse(json);
        node.ShouldNotBeNull();
        node["openapi"]?.GetValue<string>().ShouldBe("3.0.3");
    }

    [Fact]
    public void CustomResults_Problem_Should_ReturnRfc7807ProblemDetails()
    {
        var error = Error.Forbidden("Auth.Forbidden", "Access denied.");
        var result = CustomResults.Problem(error);

        result.ShouldNotBeNull();
        var statusResult = result.ShouldBeAssignableTo<IStatusCodeHttpResult>();
        statusResult.StatusCode.ShouldBe(StatusCodes.Status403Forbidden);
    }
}
