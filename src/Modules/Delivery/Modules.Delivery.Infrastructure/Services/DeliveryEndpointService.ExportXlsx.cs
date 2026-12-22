namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class DeliveryEndpointService
{
    public async Task<Result<OfflineExportFileResult>> ExportXlsxAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        bool includeFallback,
        bool includeAiDrafts,
        CancellationToken cancellationToken = default)
    {
        var scope = await ResolveExportScopeAsync(projectId, environmentId, containerId, cancellationToken);
        if (scope.IsFailure) return Result.Failure<OfflineExportFileResult>(scope.Error);

        var (project, env, container) = scope.Value;
        var allowDrafts = includeAiDrafts && !env.IsActiveProduction;
        var snapshot = await GetCachedSnapshotAsync(projectId, environmentId, containerId, cancellationToken);
        var locales = (await workspacePublicApi.GetActiveSupportedLocalesAsync(cancellationToken))
            .Where(l => !l.IsMandatoryBase && !string.Equals(l.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))
            .Take(Math.Max(1, project.LocaleCount))
            .Select(l => l.LocaleCode)
            .ToArray();

        using var workbook = new XLWorkbook();
        var sheet = workbook.Worksheets.Add("StaticText");
        WriteTextCell(sheet.Cell(1, 1), "Key");
        WriteTextCell(sheet.Cell(1, 2), "en_US");
        for (var col = 0; col < locales.Length; col++)
        {
            WriteTextCell(sheet.Cell(1, col + 3), locales[col].Replace('-', '_'));
        }
        sheet.Row(1).Style.Font.Bold = true;

        var row = 2;
        foreach (var key in snapshot.StaticTexts)
        {
            var enUs = key.Values.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))?.ValueText ?? string.Empty;
            WriteTextCell(sheet.Cell(row, 1), key.KeyIdentifier);
            WriteTextCell(sheet.Cell(row, 2), enUs);

            for (var col = 0; col < locales.Length; col++)
            {
                var loc = locales[col];
                var entry = key.Values.FirstOrDefault(v => string.Equals(v.LocaleCode, loc, StringComparison.OrdinalIgnoreCase));
                var usable = entry is not null && !string.IsNullOrWhiteSpace(entry.ValueText) &&
                             !string.Equals(entry.Status, "Missing", StringComparison.OrdinalIgnoreCase) &&
                             (allowDrafts || !string.Equals(entry.Status, "AiDraft", StringComparison.OrdinalIgnoreCase));

                // Strict domain rule: blanks stay empty by default unless includeFallback is explicitly checked
                var cellText = usable ? entry!.ValueText : (includeFallback ? enUs : string.Empty);
                WriteTextCell(sheet.Cell(row, col + 3), cellText);
            }

            row++;
        }

        using var ms = new MemoryStream();
        workbook.SaveAs(ms);
        return Result.Success(new OfflineExportFileResult(
            ms.ToArray(),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"{container.Slug}_roundtrip.xlsx"));
    }

    private static void WriteTextCell(IXLCell cell, string value)
    {
        cell.Style.NumberFormat.Format = "@";
        cell.SetValue(value ?? string.Empty);
    }
}
