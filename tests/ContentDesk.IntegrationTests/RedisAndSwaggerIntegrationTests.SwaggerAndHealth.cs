namespace ContentDesk.IntegrationTests;

public sealed partial class RedisAndSwaggerIntegrationTests
{
    [Fact]
    public async Task SwaggerUI_And_OpenApi_Should_BeEnabledInDevelopment_And_Return404InProduction()
    {
        await using var devFactory = CreateRedisFactory("Development");
        using var devClient = CreateHttpsClient(devFactory);

        var swaggerHtmlRes = await devClient.GetAsync("/swagger/index.html");
        swaggerHtmlRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var swaggerHtml = await swaggerHtmlRes.Content.ReadAsStringAsync();
        swaggerHtml.ShouldContain("ContentDesk CMS — Swagger UI (Development)");
        swaggerHtml.ShouldContain("swagger-ui");

        var swaggerIndexJsRes = await devClient.GetAsync("/swagger/index.js");
        swaggerIndexJsRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var swaggerIndexJs = await swaggerIndexJsRes.Content.ReadAsStringAsync();
        swaggerIndexJs.ShouldContain("/openapi/v1.json");

        var openApiRes = await devClient.GetAsync("/openapi/v1.json");
        openApiRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var openApiText = await openApiRes.Content.ReadAsStringAsync();
        openApiText.ShouldNotContain("application/json-patch+json");

        var openApiJson = JsonNode.Parse(openApiText)!;
        openApiJson["openapi"]?.GetValue<string>().ShouldBe("3.0.3");
        var bearerScheme = openApiJson["components"]?["securitySchemes"]?["Bearer"];
        bearerScheme.ShouldNotBeNull();
        bearerScheme["type"]?.GetValue<string>().ShouldBe("http");
        bearerScheme["scheme"]?.GetValue<string>().ShouldBe("bearer");

        await using var prodFactory = CreateRedisFactory("Production");
        using var prodClient = CreateHttpsClient(prodFactory);

        var prodSwaggerRes = await prodClient.GetAsync("/swagger/index.html");
        prodSwaggerRes.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task HealthReady_Should_ReturnHealthy_WithSqlServer2025AndRedisConnected()
    {
        await using var factory = CreateRedisFactory("Development");
        using var client = CreateHttpsClient(factory);

        var readyRes = await client.GetAsync("/health/ready");
        readyRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await readyRes.Content.ReadAsStringAsync();
        body.ShouldBe("Healthy");

        using var scope = factory.Services.CreateScope();
        var healthCheckService = scope.ServiceProvider.GetRequiredService<HealthCheckService>();
        var report = await healthCheckService.CheckHealthAsync();
        report.Status.ShouldBe(HealthStatus.Healthy);
        report.Entries.Keys.ShouldContain(key => key.Contains("redis", StringComparison.OrdinalIgnoreCase));
    }
}
