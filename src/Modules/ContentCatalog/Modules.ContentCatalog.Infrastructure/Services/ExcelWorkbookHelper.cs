namespace Modules.ContentCatalog.Infrastructure.Services;

public sealed partial class ExcelWorkbookHelper
{
    private const long MaxUploadBytes = 25L * 1024 * 1024;
    private const long MaxUncompressedZipBytes = 100L * 1024 * 1024;
    private const int MaxZipEntries = 256;
    private const int MaxRowCount = 50_000;
    private const int MaxColumnCount = 64;

    public static byte[] BuildSampleWorkbook(
        string containerSlug,
        IReadOnlyList<string> targetLocales,
        IReadOnlyList<ExistingExcelDbKey> existingKeys,
        bool includeTargetValues)
    {
        using var workbook = new XLWorkbook();
        var sheet = workbook.Worksheets.Add("StaticText");

        sheet.Cell(1, 1).SetValue("Key");
        sheet.Cell(1, 1).Style.NumberFormat.Format = "@";
        sheet.Cell(1, 2).SetValue("en_US");
        sheet.Cell(1, 2).Style.NumberFormat.Format = "@";

        for (var idx = 0; idx < targetLocales.Count; idx++)
        {
            var header = FormatLocaleUnderscore(targetLocales[idx]);
            var cell = sheet.Cell(1, idx + 3);
            cell.SetValue(header);
            cell.Style.NumberFormat.Format = "@";
        }

        sheet.SheetView.FreezeRows(1);
        sheet.Row(1).Style.Font.Bold = true;

        var rowNumber = 2;
        if (existingKeys.Count == 0)
        {
            var prefix = string.IsNullOrWhiteSpace(containerSlug) ? "app" : containerSlug.Replace('-', '.');
            WriteTextCell(sheet.Cell(rowNumber, 1), $"{prefix}.header.title");
            WriteTextCell(sheet.Cell(rowNumber, 2), "Drive Sizing Wizard");
            for (var col = 0; col < targetLocales.Count; col++)
            {
                WriteTextCell(sheet.Cell(rowNumber, col + 3), string.Empty);
            }
        }
        else
        {
            foreach (var key in existingKeys)
            {
                WriteTextCell(sheet.Cell(rowNumber, 1), key.KeyIdentifier);
                var enUs = key.Values.TryGetValue("en-US", out var enInfo) ? enInfo.ValueText : string.Empty;
                WriteTextCell(sheet.Cell(rowNumber, 2), enUs);

                for (var col = 0; col < targetLocales.Count; col++)
                {
                    var locale = targetLocales[col];
                    var cellValue = includeTargetValues && key.Values.TryGetValue(locale, out var targetInfo)
                        ? targetInfo.ValueText
                        : string.Empty;
                    WriteTextCell(sheet.Cell(rowNumber, col + 3), cellValue);
                }

                rowNumber++;
            }
        }

        sheet.Columns().AdjustToContents(1, 50);

        var guide = workbook.Worksheets.Add("Reference_Guide");
        WriteTextCell(guide.Cell(1, 1), "ContentDesk Smart Excel Roundtrip Guide");
        WriteTextCell(guide.Cell(2, 1), "1. Mandatory Columns: 'Key' and 'en_US' are required. Do not rename headers.");
        WriteTextCell(guide.Cell(3, 1), "2. Non-Destructive: Omitted keys in your upload are never deleted from the database.");
        WriteTextCell(guide.Cell(4, 1), "3. Blank Cells: Leaving a target cell blank preserves the existing DB translation.");
        WriteTextCell(guide.Cell(5, 1), "4. Protected Tokens: Preserve symbols (π, λ, Ω, Δ) and {placeholders} exactly.");
        guide.Row(1).Style.Font.Bold = true;
        guide.Protect("ContentDeskReadOnlyGuide");
        guide.Columns().AdjustToContents();

        using var output = new MemoryStream();
        workbook.SaveAs(output);
        return output.ToArray();
    }

    public static void WriteTextCell(IXLCell cell, string value)
    {
        ArgumentNullException.ThrowIfNull(cell);
        cell.Style.NumberFormat.Format = "@";
        cell.SetValue(value ?? string.Empty);
    }

    public static Result<IReadOnlyList<ParsedExcelRow>> ParseSpreadsheet(
        string fileName,
        Stream inputStream,
        long reportedLength)
    {
        if (reportedLength > MaxUploadBytes)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.FileTooLarge", "Spreadsheet exceeds the 25 MB maximum upload limit."));
        }

        using var buffer = new MemoryStream();
        inputStream.CopyTo(buffer);
        if (buffer.Length > MaxUploadBytes)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.FileTooLarge", "Spreadsheet exceeds the 25 MB maximum upload limit."));
        }

        buffer.Position = 0;
        var lowerName = (fileName ?? string.Empty).Trim().ToLowerInvariant();

        if (lowerName.EndsWith(".csv", StringComparison.Ordinal))
        {
            return ParseCsv(buffer);
        }

        if (!lowerName.EndsWith(".xlsx", StringComparison.Ordinal))
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.UnsupportedFormat", "Only .xlsx and .csv spreadsheets are supported."));
        }

        return ParseXlsxWithGuards(buffer);
    }

    private static string FormatLocaleUnderscore(string locale) =>
        locale.Replace('-', '_');
}
