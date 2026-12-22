namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SqlBulkCopyContentCatalogCloner
{
    private static DataTable BuildStaticTextKeysTable(
        IReadOnlyList<StaticTextKey> sourceKeys,
        Dictionary<Guid, Guid> keyIdMap,
        Guid targetProjectId,
        IReadOnlyDictionary<Guid, Guid> environmentIdMap,
        IReadOnlyDictionary<Guid, Guid> containerIdMap,
        DateTimeOffset utcNow)
    {
        var table = new DataTable();
        table.Columns.Add("Id", typeof(Guid));
        table.Columns.Add("ProjectId", typeof(Guid));
        table.Columns.Add("EnvironmentId", typeof(Guid));
        table.Columns.Add("ContainerId", typeof(Guid));
        table.Columns.Add("KeyIdentifier", typeof(string));
        table.Columns.Add("ContextNotes", typeof(string));
        table.Columns.Add("MaxCharacterLimit", typeof(int));
        table.Columns.Add("FormatMode", typeof(string));
        table.Columns.Add("ProtectedTokens", typeof(string));
        table.Columns.Add("SourceValueHash", typeof(byte[]));
        AddAuditColumns(table);

        foreach (var src in sourceKeys)
        {
            var row = table.NewRow();
            row["Id"] = keyIdMap[src.Id];
            row["ProjectId"] = targetProjectId;
            row["EnvironmentId"] = environmentIdMap[src.EnvironmentId];
            row["ContainerId"] = containerIdMap[src.ContainerId];
            row["KeyIdentifier"] = src.KeyIdentifier;
            row["ContextNotes"] = (object?)src.ContextNotes ?? DBNull.Value;
            row["MaxCharacterLimit"] = (object?)src.MaxCharacterLimit ?? DBNull.Value;
            row["FormatMode"] = src.FormatMode.ToString();
            row["ProtectedTokens"] = src.ProtectedTokensJson;
            row["SourceValueHash"] = src.SourceValueHash;
            SetAuditValues(row, src, utcNow);
            table.Rows.Add(row);
        }

        return table;
    }

    private static DataTable BuildStaticTextValuesTable(
        IReadOnlyList<StaticTextValue> sourceValues,
        Dictionary<Guid, Guid> valueIdMap,
        Dictionary<Guid, Guid> keyIdMap,
        Guid targetProjectId,
        IReadOnlyDictionary<Guid, Guid> environmentIdMap,
        DateTimeOffset utcNow)
    {
        var table = new DataTable();
        table.Columns.Add("Id", typeof(Guid));
        table.Columns.Add("StaticTextKeyId", typeof(Guid));
        table.Columns.Add("ProjectId", typeof(Guid));
        table.Columns.Add("EnvironmentId", typeof(Guid));
        table.Columns.Add("LocaleCode", typeof(string));
        table.Columns.Add("ValueText", typeof(string));
        table.Columns.Add("ValueHash", typeof(byte[]));
        table.Columns.Add("Status", typeof(string));
        table.Columns.Add("ConfidenceScore", typeof(byte));
        table.Columns.Add("RuleQaFlags", typeof(string));
        table.Columns.Add("IsOutdated", typeof(bool));
        table.Columns.Add("Version", typeof(int));
        table.Columns.Add("UpdatedByUserId", typeof(Guid));
        AddAuditColumns(table);

        foreach (var src in sourceValues)
        {
            var row = table.NewRow();
            row["Id"] = valueIdMap[src.Id];
            row["StaticTextKeyId"] = keyIdMap[src.StaticTextKeyId];
            row["ProjectId"] = targetProjectId;
            row["EnvironmentId"] = environmentIdMap[src.EnvironmentId];
            row["LocaleCode"] = src.LocaleCode;
            row["ValueText"] = src.ValueText;
            row["ValueHash"] = src.ValueHash;
            row["Status"] = src.Status.ToString();
            row["ConfidenceScore"] = (object?)src.ConfidenceScore ?? DBNull.Value;
            row["RuleQaFlags"] = src.RuleQaFlagsJson;
            row["IsOutdated"] = src.IsOutdated;
            row["Version"] = src.Version;
            row["UpdatedByUserId"] = (object?)src.UpdatedByUserId ?? DBNull.Value;
            SetAuditValues(row, src, utcNow);
            table.Rows.Add(row);
        }

        return table;
    }
}
