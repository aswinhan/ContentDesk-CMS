namespace Modules.ContentCatalog.Infrastructure.Services;

public sealed partial class ExcelWorkbookHelper
{
    public static Result<IReadOnlyList<ParsedExcelRow>> ParseCsv(MemoryStream buffer)
    {
        buffer.Position = 0;
        using var reader = new StreamReader(buffer, Encoding.UTF8, detectEncodingFromByteOrderMarks: true, leaveOpen: true);
        using var csv = CsvReader.Create(reader, new CsvReaderOptions
        {
            HasHeader = true,
            MissingField = CsvMissingFieldHandling.ReturnEmpty
        });

        var headers = csv.Headers.Select(h => h.Trim()).ToList();
        if (headers.Count == 0)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.EmptyCsv", "CSV file has no header row."));
        }

        if (headers.Count > MaxColumnCount)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                Error.Validation("Excel.TooManyColumns", $"CSV exceeds {MaxColumnCount} column limit."));
        }

        var headerMapResult = MapHeaders(headers);
        if (headerMapResult.IsFailure)
        {
            return Result.Failure<IReadOnlyList<ParsedExcelRow>>(headerMapResult.Error);
        }

        var (keyCol, enUsCol, localeCols) = headerMapResult.Value;
        var rows = new List<ParsedExcelRow>();

        while (csv.Read())
        {
            if (rows.Count >= MaxRowCount)
            {
                return Result.Failure<IReadOnlyList<ParsedExcelRow>>(
                    Error.Validation("Excel.TooManyRows", $"CSV exceeds {MaxRowCount} row limit."));
            }

            var keyIdentifier = csv.GetString(keyCol).Trim();
            var enUsValue = csv.GetString(enUsCol);
            if (string.IsNullOrWhiteSpace(keyIdentifier) && string.IsNullOrWhiteSpace(enUsValue))
            {
                continue;
            }

            var targets = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var (colIdx, localeCode) in localeCols)
            {
                targets[localeCode] = csv.GetString(colIdx);
            }

            rows.Add(new ParsedExcelRow(keyIdentifier, enUsValue, targets));
        }

        return Result.Success<IReadOnlyList<ParsedExcelRow>>(rows);
    }

    private static Result<(int KeyCol, int EnUsCol, List<(int ColIdx, string LocaleCode)> LocaleCols)> MapHeaders(
        List<string> headers)
    {
        var keyCol = -1;
        var enUsCol = -1;
        var localeCols = new List<(int, string)>();

        for (var idx = 0; idx < headers.Count; idx++)
        {
            var header = headers[idx].Trim();
            if (string.IsNullOrWhiteSpace(header))
            {
                continue;
            }

            if (keyCol < 0 && (header.Equals("Key", StringComparison.OrdinalIgnoreCase) ||
                               header.Equals("KeyPath", StringComparison.OrdinalIgnoreCase) ||
                               header.Equals("KeyIdentifier", StringComparison.OrdinalIgnoreCase)))
            {
                keyCol = idx;
                continue;
            }

            var normalizedLocale = NormalizeHeaderToLocale(header);
            if (normalizedLocale.Equals("en-US", StringComparison.OrdinalIgnoreCase))
            {
                enUsCol = idx;
                continue;
            }

            localeCols.Add((idx, normalizedLocale));
        }

        if (keyCol < 0)
        {
            return Result.Failure<(int, int, List<(int, string)>)>(
                Error.Validation("Excel.MissingKeyColumn", "Mandatory 'Key' column is missing."));
        }

        if (enUsCol < 0)
        {
            return Result.Failure<(int, int, List<(int, string)>)>(
                Error.Validation("Excel.MissingEnUsColumn", "Mandatory 'en_US' / 'en-US' column is missing."));
        }

        return Result.Success((keyCol, enUsCol, localeCols));
    }

    public static string NormalizeHeaderToLocale(string header) =>
        header.Trim().Replace('_', '-');
}
