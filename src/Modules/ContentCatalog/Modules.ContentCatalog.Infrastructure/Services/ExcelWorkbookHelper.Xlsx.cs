namespace Modules.ContentCatalog.Infrastructure.Services;

public sealed partial class ExcelWorkbookHelper
{
    public static Result<IReadOnlyList<ParsedExcelRow>> ParseXlsxWithGuards(MemoryStream buffer)
    {
        if (buffer.Length < 4)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.InvalidZipHeader", "Uploaded .xlsx file is empty or corrupted."));
        }

        var rawBytes = buffer.GetBuffer();
        if (rawBytes[0] != 0x50 || rawBytes[1] != 0x4B)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.InvalidPkMagicBytes", "Uploaded .xlsx file does not have a valid PK ZIP signature."));
        }

        var zipGuardResult = ValidateZipBounds(buffer);
        if (zipGuardResult.IsFailure)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(zipGuardResult.Error);
        }

        buffer.Position = 0;
        using var workbook = new XLWorkbook(buffer);
        var worksheet = workbook.Worksheets.FirstOrDefault(ws =>
            string.Equals(ws.Name, "StaticText", StringComparison.OrdinalIgnoreCase))
            ?? workbook.Worksheets.FirstOrDefault();

        if (worksheet is null)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.EmptyWorkbook", "Workbook does not contain any worksheets."));
        }

        var usedRange = worksheet.RangeUsed();
        if (usedRange is null)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.EmptySheet", "Spreadsheet contains no rows."));
        }

        var rowCount = usedRange.RowCount();
        var colCount = usedRange.ColumnCount();
        if (rowCount > MaxRowCount || colCount > MaxColumnCount)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.BoundsExceeded", $"Spreadsheet exceeds maximum bounds ({MaxRowCount} rows, {MaxColumnCount} columns)."));
        }

        var firstRow = usedRange.FirstRow();
        var headers = new List<string>(colCount);
        for (var col = 1; col <= colCount; col++)
        {
            headers.Add(firstRow.Cell(col).GetString().Trim());
        }

        var headerMapResult = MapHeaders(headers);
        if (headerMapResult.IsFailure)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(headerMapResult.Error);
        }

        var (keyCol, enUsCol, localeCols) = headerMapResult.Value;
        var rows = new List<ParsedExcelRow>(Math.Max(0, rowCount - 1));

        foreach (var row in usedRange.RowsUsed().Skip(1))
        {
            var keyIdentifier = row.Cell(keyCol + 1).GetString().Trim();
            var enUsValue = row.Cell(enUsCol + 1).GetString();
            if (string.IsNullOrWhiteSpace(keyIdentifier) && string.IsNullOrWhiteSpace(enUsValue))
            {
                continue;
            }

            var targets = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var (colIdx, localeCode) in localeCols)
            {
                targets[localeCode] = row.Cell(colIdx + 1).GetString();
            }

            rows.Add(new ParsedExcelRow(keyIdentifier, enUsValue, targets));
        }

        return Result.Success<IReadOnlyList<ParsedExcelRow>>(rows);
    }

    private static Result ValidateZipBounds(MemoryStream buffer)
    {
        try
        {
            buffer.Position = 0;
            using var archive = new ZipArchive(buffer, ZipArchiveMode.Read, leaveOpen: true);
            if (archive.Entries.Count > MaxZipEntries)
            {
                return Result.Failure(Error.Validation("Excel.ZipEntryLimit", "Workbook archive exceeds maximum entry count."));
            }

            long totalUncompressed = 0;
            var scratch = new byte[8192];
            foreach (var entry in archive.Entries)
            {
                using var entryStream = entry.Open();
                int read;
                while ((read = entryStream.Read(scratch, 0, scratch.Length)) > 0)
                {
                    totalUncompressed += read;
                    if (totalUncompressed > MaxUncompressedZipBytes)
                    {
                        return Result.Failure(Error.Validation("Excel.ZipBombRejected", "Decompressed workbook exceeds 100 MB safety limit."));
                    }
                }
            }

            var ratio = totalUncompressed / (double)Math.Max(1, buffer.Length);
            if (ratio > 100.0 && totalUncompressed > 10 * 1024 * 1024)
            {
                return Result.Failure(Error.Validation("Excel.ZipBombRejected", "Suspicious compression ratio detected in uploaded workbook."));
            }

            return Result.Success();
        }
        catch (InvalidDataException)
        {
            return Result.Failure(Error.Validation("Excel.CorruptArchive", "Uploaded .xlsx file is not a valid ZIP archive."));
        }
    }
}
