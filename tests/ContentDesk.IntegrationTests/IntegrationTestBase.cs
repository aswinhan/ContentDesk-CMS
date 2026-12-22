namespace ContentDesk.IntegrationTests;

public abstract class IntegrationTestBase(SqlServer2025Fixture databaseFixture)
{
    protected const string DevSeedPassword = "ABB@ContentDesk2026";
    protected string DatabaseConnectionString => databaseFixture.ConnectionString;


    protected WebApplicationFactory<Program> CreateFactory()
    {
        var csb = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(databaseFixture.ConnectionString)
        {
            InitialCatalog = "ContentDeskDb"
        };

        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:ContentDeskDb"] = csb.ConnectionString,
                    ["Jwt:SigningKey"] = "IntegrationTestSigningKey_AtLeast32CharactersLong_2026!",
                    ["DevSeed:DefaultPassword"] = DevSeedPassword
                });
            });
        });
    }

    protected static HttpClient CreateHttpsClient(WebApplicationFactory<Program> factory) =>
        factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = false
        });

    protected static async Task<(string AccessToken, string RefreshCookie, JsonNode Payload)> SignInAsync(
        HttpClient client,
        string email,
        string password = DevSeedPassword)
    {
        var response = await client.PostAsJsonAsync("/api/v1/auth/signin", new
        {
            email,
            password,
            rememberMe = true
        });
        response.StatusCode.ShouldBe(HttpStatusCode.OK);

        var cookie = ExtractRefreshCookie(response);
        cookie.ShouldNotBeNullOrWhiteSpace();

        var json = JsonNode.Parse(await response.Content.ReadAsStringAsync())!;
        var token = json["accessToken"]!.GetValue<string>();
        return (token, cookie, json);
    }

    protected static string? ExtractRefreshCookie(HttpResponseMessage response)
    {
        if (!response.Headers.TryGetValues("Set-Cookie", out var setCookies))
        {
            return null;
        }

        foreach (var header in setCookies)
        {
            var firstPart = header.Split(';', 2)[0];
            if (firstPart.StartsWith("contentdesk_refresh=", StringComparison.Ordinal))
            {
                return firstPart;
            }
        }

        return null;
    }

    protected static HttpRequestMessage WithBearer(HttpMethod method, string url, string accessToken, object? body = null)
    {
        var request = new HttpRequestMessage(method, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        return request;
    }
}