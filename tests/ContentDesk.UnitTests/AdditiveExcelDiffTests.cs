namespace ContentDesk.UnitTests;

public sealed class AdditiveExcelDiffTests
{
    [Fact]
    public void ComputeDiff_Should_ClassifyNewSkippedBlankNonErasureConflictsAndZeroDeleted()
    {
        var existingKeyId = Guid.NewGuid();
        var omittedKeyId = Guid.NewGuid();

        var existingDbKeys = new Dictionary<string, ExistingExcelDbKey>(StringComparer.OrdinalIgnoreCase)
        {
            ["wizard.title"] = new ExistingExcelDbKey(
                existingKeyId,
                "wizard.title",
                75,
                ContentFormatMode.PlainText,
                new Dictionary<string, ExistingExcelValueInfo>(StringComparer.OrdinalIgnoreCase)
                {
                    ["en-US"] = new("Drive\nWizard", CatalogHashHelper.ComputeSha256Bytes("Drive\nWizard")),
                    ["de-DE"] = new("Antriebsassistent", CatalogHashHelper.ComputeSha256Bytes("Antriebsassistent")),
                    ["fr-FR"] = new("Assistant", CatalogHashHelper.ComputeSha256Bytes("Assistant"))
                }),
            ["wizard.omitted"] = new ExistingExcelDbKey(
                omittedKeyId,
                "wizard.omitted",
                75,
                ContentFormatMode.PlainText,
                new Dictionary<string, ExistingExcelValueInfo>(StringComparer.OrdinalIgnoreCase)
                {
                    ["en-US"] = new("Keep me", CatalogHashHelper.ComputeSha256Bytes("Keep me"))
                })
        };

        var uploadedRows = new List<ParsedExcelRow>
        {
            new("wizard.title", "Drive\r\nWizard", new Dictionary<string, string>
            {
                ["de-DE"] = "Antriebs-Assistent Neu", // Modified -> Conflict
                ["fr-FR"] = ""                        // Blank -> Preserve existing DB (Skipped)
            }),
            new("wizard.new_key", "New Key Label", new Dictionary<string, string>
            {
                ["de-DE"] = "Neuer Schlüssel"
            })
        };

        var result = AdditiveExcelDiffEngine.ComputeDiff(uploadedRows, existingDbKeys, isTranslatorRole: false);
        result.IsSuccess.ShouldBeTrue();

        var diff = result.Value;
        diff.NewKeys.Count.ShouldBe(1);
        diff.NewKeys[0].KeyIdentifier.ShouldBe("wizard.new_key");
        diff.SkippedCount.ShouldBe(2); // identical en-US (\r\n normalized to \n) + blank fr-FR preserved
        diff.Conflicts.Count.ShouldBe(1);
        diff.Conflicts[0].LocaleCode.ShouldBe("de-DE");
        diff.Conflicts[0].ExistingDbValue.ShouldBe("Antriebsassistent");
        diff.Conflicts[0].UploadedExcelValue.ShouldBe("Antriebs-Assistent Neu");
        diff.DeletedCount.ShouldBe(0);
    }

    [Fact]
    public void ComputeDiff_Should_RejectCaseInsensitiveDuplicateKeysInFile()
    {
        var existingDbKeys = new Dictionary<string, ExistingExcelDbKey>(StringComparer.OrdinalIgnoreCase);
        var rows = new List<ParsedExcelRow>
        {
            new("header.title", "Title", new Dictionary<string, string>()),
            new("HEADER.TITLE", "Duplicate", new Dictionary<string, string>())
        };

        var result = AdditiveExcelDiffEngine.ComputeDiff(rows, existingDbKeys, isTranslatorRole: false);
        result.IsFailure.ShouldBeTrue();
        result.Error.Code.ShouldBe("Excel.DuplicateKey");
    }

    [Fact]
    public void ComputeDiff_Should_BlockTranslatorFromOverwritingExistingEnUs()
    {
        var existingDbKeys = new Dictionary<string, ExistingExcelDbKey>(StringComparer.OrdinalIgnoreCase)
        {
            ["header.title"] = new ExistingExcelDbKey(
                Guid.NewGuid(),
                "header.title",
                75,
                ContentFormatMode.PlainText,
                new Dictionary<string, ExistingExcelValueInfo>(StringComparer.OrdinalIgnoreCase)
                {
                    ["en-US"] = new("Original Title", CatalogHashHelper.ComputeSha256Bytes("Original Title"))
                })
        };

        var rows = new List<ParsedExcelRow>
        {
            new("header.title", "Modified Title", new Dictionary<string, string>())
        };

        var result = AdditiveExcelDiffEngine.ComputeDiff(rows, existingDbKeys, isTranslatorRole: true);
        result.IsFailure.ShouldBeTrue();
        result.Error.Type.ShouldBe(ErrorType.Forbidden);
    }

    [Fact]
    public void BuildSampleWorkbook_Should_NeutralizeFormulaInjectionWithTextCells()
    {
        var existingKeys = new List<ExistingExcelDbKey>
        {
            new(
                Guid.NewGuid(),
                "security.formula_test",
                100,
                ContentFormatMode.PlainText,
                new Dictionary<string, ExistingExcelValueInfo>(StringComparer.OrdinalIgnoreCase)
                {
                    ["en-US"] = new("=CMD|'/C calc'!A0", CatalogHashHelper.ComputeSha256Bytes("=CMD|'/C calc'!A0")),
                    ["de-DE"] = new("+1+1", CatalogHashHelper.ComputeSha256Bytes("+1+1"))
                })
        };

        var bytes = ExcelWorkbookHelper.BuildSampleWorkbook("drive-sizing-wizard", ["de-DE"], existingKeys, includeTargetValues: true);
        using var stream = new MemoryStream(bytes);
        using var workbook = new XLWorkbook(stream);
        var sheet = workbook.Worksheet("StaticText");

        var enUsCell = sheet.Cell(2, 2);
        enUsCell.DataType.ShouldBe(XLDataType.Text);
        enUsCell.HasFormula.ShouldBeFalse();
        enUsCell.Style.NumberFormat.Format.ShouldBe("@");
        enUsCell.GetString().ShouldBe("=CMD|'/C calc'!A0");

        var deCell = sheet.Cell(2, 3);
        deCell.DataType.ShouldBe(XLDataType.Text);
        deCell.HasFormula.ShouldBeFalse();
        deCell.GetString().ShouldBe("+1+1");
    }

    [Fact]
    public void ParseSpreadsheet_Should_ParseCsvRoundtripPayload()
    {
        const string csvText = """
            Key,en_US,de_DE,fr_FR
            wizard.inertia.coupling_note,"Compute shaft coupling factor λ = 2π · {inertia} before commissioning.","Wellenkupplungsfaktor λ = 2π · {inertia} vor Inbetriebnahme berechnen.","Calculer le facteur d'accouplement λ = 2π · {inertia} avant mise en service."
            wizard.header.primary_cta,"Commission Drive {driveModel} ({count} axes)","Antrieb {driveModel} jetzt starten ({count} Achsen)","Mettre en service le variateur {driveModel} ({count} axes)"
            """;
        var bytes = System.Text.Encoding.UTF8.GetBytes(csvText);
        using var stream = new MemoryStream(bytes);

        var result = ExcelWorkbookHelper.ParseSpreadsheet("static_text_roundtrip.csv", stream, bytes.Length);
        result.IsSuccess.ShouldBeTrue();
        result.Value.Count.ShouldBe(2);
        result.Value[0].KeyIdentifier.ShouldBe("wizard.inertia.coupling_note");
        result.Value[0].TargetTranslations["de-DE"].ShouldContain("λ = 2π");
    }
}
