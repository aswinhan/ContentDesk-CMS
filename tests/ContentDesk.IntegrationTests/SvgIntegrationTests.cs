namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class SvgIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    [Fact]
    public async Task SvgUpload_Should_BlockXxe_SanitizeInlineXml_And_ProtectTargetsOnBaseReplace()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
        var svgsUrl = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaStageId:D}/containers/{M5SeedIds.ContainerZeldaStageMotorWiringId:D}/svgs";

        // 1. Reject XXE DTD injection
        const string xxeSvg = "<?xml version=\"1.0\"?><!DOCTYPE svg [<!ENTITY x SYSTEM \"file:///etc/passwd\">]><svg xmlns=\"http://www.w3.org/2000/svg\"><text>&x;</text></svg>";
        using var xxeForm = new MultipartFormDataContent
        {
            { new StringContent("diagram.xxe.test"), "keyPath" },
            { new StringContent("XXE Test"), "title" },
            { new ByteArrayContent(Encoding.UTF8.GetBytes(xxeSvg)), "file", "xxe.svg" }
        };
        using var xxeReq = new HttpRequestMessage(HttpMethod.Post, svgsUrl) { Content = xxeForm };
        xxeReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        (await client.SendAsync(xxeReq)).StatusCode.ShouldBe(HttpStatusCode.BadRequest);

        // 2. Upload dirty SVG (multipart) -> strips <script> and stores inline sanitized XML + SHA-256
        var svgKey = $"diagram.test.{Guid.NewGuid():N}"[..22];
        const string dirtySvg = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\" onload=\"alert(1)\"><script>alert(2)</script><circle cx=\"50\" cy=\"50\" r=\"20\"/></svg>";
        using var uploadForm = new MultipartFormDataContent
        {
            { new StringContent(svgKey), "keyPath" },
            { new StringContent("Dirty SVG"), "title" }
        };
        var fileContent = new ByteArrayContent(Encoding.UTF8.GetBytes(dirtySvg));
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/svg+xml");
        uploadForm.Add(fileContent, "file", "diagram.svg");

        using var uploadReq = new HttpRequestMessage(HttpMethod.Post, svgsUrl) { Content = uploadForm };
        uploadReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var uploadRes = await client.SendAsync(uploadReq);
        uploadRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var createdSvg = JsonNode.Parse(await uploadRes.Content.ReadAsStringAsync())!;
        var svgId = createdSvg["id"]!.GetValue<string>();
        createdSvg["sha256"]!.GetValue<string>().Length.ShouldBe(64);
        createdSvg["enUsSvg"]!.GetValue<string>().ShouldNotContain("<script");
        createdSvg["enUsSvg"]!.GetValue<string>().ShouldNotContain("onload");

        // 3. Upload de-DE SVG variant, then replace en-US base -> de-DE remains untouched
        const string deSvg = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\"><text x=\"10\" y=\"20\">Netz DE</text></svg>";
        using var deReq = WithBearer(HttpMethod.Put, $"{svgsUrl}/{svgId}/locales/de-DE", adminToken, new { svgContent = deSvg });
        (await client.SendAsync(deReq)).StatusCode.ShouldBe(HttpStatusCode.OK);

        const string newBaseSvg = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\"><rect width=\"40\" height=\"40\"/></svg>";
        using var baseReq = WithBearer(HttpMethod.Put, $"{svgsUrl}/{svgId}/base", adminToken, new { svgContent = newBaseSvg });
        var baseRes = await client.SendAsync(baseReq);
        baseRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var afterBaseJson = JsonNode.Parse(await baseRes.Content.ReadAsStringAsync())!;
        afterBaseJson["asset"]!["localeSvgs"]!["de-DE"]!.GetValue<string>().ShouldContain("Netz DE");
        afterBaseJson["asset"]!["enUsSvg"]!.GetValue<string>().ShouldContain("<rect");

        // 4. Multipart .svg upload with application/octet-stream MIME type (common in Postman/curl) also succeeds
        var octetKey = $"diagram.octet.{Guid.NewGuid():N}"[..23];
        using var octetForm = new MultipartFormDataContent
        {
            { new StringContent(octetKey), "keyPath" },
            { new StringContent("Octet SVG"), "title" }
        };
        var octetFile = new ByteArrayContent(Encoding.UTF8.GetBytes("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"50\" r=\"20\"/></svg>"));
        octetFile.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        octetForm.Add(octetFile, "file", "wiring_en_us.svg");

        using var octetReq = new HttpRequestMessage(HttpMethod.Post, svgsUrl) { Content = octetForm };
        octetReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        (await client.SendAsync(octetReq)).StatusCode.ShouldBe(HttpStatusCode.Created);
    }

    [Fact]
    public async Task SvgUploadEndpoints_Should_Return403ForReviewer_BeforePayloadParsing()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (reviewerToken, _, _) = await SignInAsync(client, "fyodor.dostoevsky@in.abb.com");
        var svgsUrl = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaStageId:D}/containers/{M5SeedIds.ContainerZeldaStageMotorWiringId:D}/svgs";

        using var createEmptyReq = WithBearer(HttpMethod.Post, svgsUrl, reviewerToken);
        var createRes = await client.SendAsync(createEmptyReq);
        createRes.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        JsonNode.Parse(await createRes.Content.ReadAsStringAsync())!["code"]!.GetValue<string>().ShouldBe("Auth.Forbidden");

        using var baseEmptyReq = WithBearer(HttpMethod.Put, $"{svgsUrl}/{Guid.NewGuid():D}/base", reviewerToken);
        var baseRes = await client.SendAsync(baseEmptyReq);
        baseRes.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        JsonNode.Parse(await baseRes.Content.ReadAsStringAsync())!["code"]!.GetValue<string>().ShouldBe("Auth.Forbidden");

        using var localeEmptyReq = WithBearer(HttpMethod.Put, $"{svgsUrl}/{Guid.NewGuid():D}/locales/de-DE", reviewerToken);
        var localeRes = await client.SendAsync(localeEmptyReq);
        localeRes.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        JsonNode.Parse(await localeRes.Content.ReadAsStringAsync())!["code"]!.GetValue<string>().ShouldBe("Auth.Forbidden");
    }
}
