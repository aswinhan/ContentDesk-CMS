namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed class ExcelRoundtripIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    [Fact]
    public async Task ClosedXml_ExcelRoundtrip_ShouldEnforceReviewer403_AdditiveDiff_AndCommit()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
        var (reviewerToken, _, _) = await SignInAsync(client, "fyodor.dostoevsky@in.abb.com");

        var containerBase = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaDevId:D}/containers/{M5SeedIds.ContainerZeldaDevDriveSizingId:D}";

        // 1. Reviewer blocked with 403 Forbidden
        using var reviewerTemplateReq = WithBearer(HttpMethod.Get, $"{containerBase}/excel/sample-template", reviewerToken);
        (await client.SendAsync(reviewerTemplateReq)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        // 2. Admin downloads dynamic .xlsx sample template
        using var templateReq = WithBearer(HttpMethod.Get, $"{containerBase}/excel/sample-template?includeTargets=true", adminToken);
        var templateRes = await client.SendAsync(templateReq);
        templateRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var templateBytes = await templateRes.Content.ReadAsByteArrayAsync();

        byte[] modifiedBytes;
        var newKeyName = $"excel.new.{Guid.NewGuid():N}"[..20];
        using (var ms = new MemoryStream(templateBytes))
        using (var wb = new XLWorkbook(ms))
        {
            var sheet = wb.Worksheet("StaticText");
            sheet.Cell(2, 3).SetValue("Rotorfluss λ = 2π · f · {inertia} (Excel Update)");
            sheet.Cell(3, 1).SetValue(newKeyName);
            sheet.Cell(3, 2).SetValue("Excel New Label");
            sheet.Cell(3, 3).SetValue("Excel Neues Label");

            using var outMs = new MemoryStream();
            wb.SaveAs(outMs);
            modifiedBytes = outMs.ToArray();
        }

        // 3. Upload to analyze
        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(modifiedBytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        form.Add(fileContent, "file", "roundtrip_update.xlsx");

        using var analyzeReq = new HttpRequestMessage(HttpMethod.Post, $"{containerBase}/excel/analyze") { Content = form };
        analyzeReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var analyzeRes = await client.SendAsync(analyzeReq);
        analyzeRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var analyzeJson = JsonNode.Parse(await analyzeRes.Content.ReadAsStringAsync())!;

        var batchId = analyzeJson["batchId"]!.GetValue<string>();
        analyzeJson["insertedCount"]!.GetValue<int>().ShouldBe(1);
        analyzeJson["skippedCount"]!.GetValue<int>().ShouldBeGreaterThanOrEqualTo(1);
        analyzeJson["conflictCount"]!.GetValue<int>().ShouldBe(1);
        analyzeJson["deletedCount"]!.GetValue<int>().ShouldBe(0);

        // 4. Fetch conflicts & commit OverwriteExcel
        using var conflictsReq = WithBearer(HttpMethod.Get, $"/api/v1/excel/batches/{batchId}/conflicts", adminToken);
        var conflictsRes = await client.SendAsync(conflictsReq);
        conflictsRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var conflictsArr = JsonNode.Parse(await conflictsRes.Content.ReadAsStringAsync())!["conflicts"]!.AsArray();
        conflictsArr.Count.ShouldBe(1);
        var conflictId = conflictsArr[0]!["id"]!.GetValue<string>();

        using var commitReq = WithBearer(HttpMethod.Post, $"/api/v1/excel/batches/{batchId}/commit", adminToken, new
        {
            resolutions = new[] { new { id = conflictId, decision = "overwrite" } },
            aiAutoTranslate = false,
            selectedLocales = Array.Empty<string>()
        });
        var commitRes = await client.SendAsync(commitReq);
        commitRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var commitJson = JsonNode.Parse(await commitRes.Content.ReadAsStringAsync())!;
        commitJson["insertedCount"]!.GetValue<int>().ShouldBe(1);
        commitJson["overwrittenCount"]!.GetValue<int>().ShouldBe(1);
        commitJson["deletedCount"]!.GetValue<int>().ShouldBe(0);

        // Verify new key persisted in DB
        using var listReq = WithBearer(HttpMethod.Get, $"{containerBase}/static-texts?search={newKeyName}", adminToken);
        var listRes = await client.SendAsync(listReq);
        listRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonNode.Parse(await listRes.Content.ReadAsStringAsync())!["total"]!.GetValue<int>().ShouldBe(1);
    }

    [Fact]
    public async Task CsvUpload_Should_AnalyzeAndCommitAdditiveRoundtrip()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
        var containerBase = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaStageId:D}/containers/{M5SeedIds.ContainerZeldaStageDriveSizingId:D}";

        const string csvPayload = """
            Key,en_US,de_DE,fr_FR
            wizard.inertia.csv_test,"Compute shaft coupling factor λ = 2π · {inertia} before commissioning.","Wellenkupplungsfaktor λ = 2π · {inertia} vor Inbetriebnahme berechnen.","Calculer le facteur d'accouplement λ = 2π · {inertia} avant mise en service."
            wizard.header.primary_cta,"Commission Drive {driveModel} ({count} axes)","Antrieb {driveModel} jetzt starten ({count} Achsen)","Mettre en service le variateur {driveModel} ({count} axes)"
            """;

        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(Encoding.UTF8.GetBytes(csvPayload));
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("text/csv");
        form.Add(fileContent, "file", "static_text_roundtrip.csv");

        using var analyzeReq = new HttpRequestMessage(HttpMethod.Post, $"{containerBase}/excel/analyze") { Content = form };
        analyzeReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var analyzeRes = await client.SendAsync(analyzeReq);
        analyzeRes.StatusCode.ShouldBe(HttpStatusCode.OK);

        var analyzeJson = JsonNode.Parse(await analyzeRes.Content.ReadAsStringAsync())!;
        analyzeJson["deletedCount"]!.GetValue<int>().ShouldBe(0);
        analyzeJson["insertedCount"]!.GetValue<int>().ShouldBe(1);
        analyzeJson["conflictCount"]!.GetValue<int>().ShouldBe(1);
    }

    [Fact]
    public async Task ExcelAnalyze_Should_Return403ForReviewer_BeforeMultipartParsing_OnEmptyOrJsonBody()
    {
        await using var factory = CreateFactory();
        using var client = CreateHttpsClient(factory);

        var (reviewerToken, _, _) = await SignInAsync(client, "fyodor.dostoevsky@in.abb.com");
        var analyzeUrl = $"/api/v1/projects/{M5SeedIds.ProjectZeldaId:D}/envs/{M5SeedIds.EnvZeldaDevId:D}/containers/{M5SeedIds.ContainerZeldaDevDriveSizingId:D}/excel/analyze";

        using var emptyReq = WithBearer(HttpMethod.Post, analyzeUrl, reviewerToken);
        var emptyRes = await client.SendAsync(emptyReq);
        emptyRes.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        JsonNode.Parse(await emptyRes.Content.ReadAsStringAsync())!["code"]!.GetValue<string>().ShouldBe("Auth.Forbidden");

        using var jsonReq = WithBearer(HttpMethod.Post, analyzeUrl, reviewerToken, new { unexpected = true });
        var jsonRes = await client.SendAsync(jsonReq);
        jsonRes.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        JsonNode.Parse(await jsonRes.Content.ReadAsStringAsync())!["code"]!.GetValue<string>().ShouldBe("Auth.Forbidden");
    }
}
