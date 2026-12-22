namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SqlBulkCopyContentCatalogCloner
{
    private static DataTable BuildRevisionsTable(
        IReadOnlyList<StaticTextValueRevision> sourceRevisions,
        Dictionary<Guid, Guid> valueIdMap,
        DateTimeOffset utcNow)
    {
        var table = new DataTable();
        table.Columns.Add("Id", typeof(Guid));
        table.Columns.Add("StaticTextValueId", typeof(Guid));
        table.Columns.Add("Version", typeof(int));
        table.Columns.Add("ValueText", typeof(string));
        table.Columns.Add("Status", typeof(string));
        table.Columns.Add("ChangedByUserId", typeof(Guid));
        table.Columns.Add("ChangedByActorType", typeof(string));
        table.Columns.Add("ChangeReason", typeof(string));
        table.Columns.Add("CreatedAtUtc", typeof(DateTimeOffset));

        foreach (var src in sourceRevisions)
        {
            var row = table.NewRow();
            row["Id"] = Guid.NewGuid();
            row["StaticTextValueId"] = valueIdMap[src.StaticTextValueId];
            row["Version"] = src.Version;
            row["ValueText"] = src.ValueText;
            row["Status"] = src.Status.ToString();
            row["ChangedByUserId"] = (object?)src.ChangedByUserId ?? DBNull.Value;
            row["ChangedByActorType"] = src.ChangedByActorType.ToString();
            row["ChangeReason"] = (object?)src.ChangeReason ?? DBNull.Value;
            row["CreatedAtUtc"] = utcNow;
            table.Rows.Add(row);
        }

        return table;
    }

    private static DataTable BuildSvgKeysTable(
        IReadOnlyList<SvgImageKey> sourceSvgKeys,
        Dictionary<Guid, Guid> svgKeyIdMap,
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
        table.Columns.Add("Description", typeof(string));
        AddAuditColumns(table);

        foreach (var src in sourceSvgKeys)
        {
            var row = table.NewRow();
            row["Id"] = svgKeyIdMap[src.Id];
            row["ProjectId"] = targetProjectId;
            row["EnvironmentId"] = environmentIdMap[src.EnvironmentId];
            row["ContainerId"] = containerIdMap[src.ContainerId];
            row["KeyIdentifier"] = src.KeyIdentifier;
            row["Description"] = (object?)src.Description ?? DBNull.Value;
            SetAuditValues(row, src, utcNow);
            table.Rows.Add(row);
        }

        return table;
    }

    private static DataTable BuildSvgVariantsTable(
        IReadOnlyList<SvgImageVariant> sourceSvgVariants,
        Dictionary<Guid, Guid> svgKeyIdMap,
        Guid targetProjectId,
        IReadOnlyDictionary<Guid, Guid> environmentIdMap,
        DateTimeOffset utcNow)
    {
        var table = new DataTable();
        table.Columns.Add("Id", typeof(Guid));
        table.Columns.Add("SvgImageKeyId", typeof(Guid));
        table.Columns.Add("ProjectId", typeof(Guid));
        table.Columns.Add("EnvironmentId", typeof(Guid));
        table.Columns.Add("LocaleCode", typeof(string));
        table.Columns.Add("SanitizedSvgXml", typeof(string));
        table.Columns.Add("Sha256Checksum", typeof(string));
        table.Columns.Add("ByteSize", typeof(int));
        table.Columns.Add("OriginalFileName", typeof(string));
        table.Columns.Add("UploadedByUserId", typeof(Guid));
        table.Columns.Add("UploadedAtUtc", typeof(DateTimeOffset));
        AddAuditColumns(table);

        foreach (var src in sourceSvgVariants)
        {
            var row = table.NewRow();
            row["Id"] = Guid.NewGuid();
            row["SvgImageKeyId"] = svgKeyIdMap[src.SvgImageKeyId];
            row["ProjectId"] = targetProjectId;
            row["EnvironmentId"] = environmentIdMap[src.EnvironmentId];
            row["LocaleCode"] = src.LocaleCode;
            row["SanitizedSvgXml"] = src.SanitizedSvgXml;
            row["Sha256Checksum"] = src.Sha256Checksum;
            row["ByteSize"] = src.ByteSize;
            row["OriginalFileName"] = src.OriginalFileName;
            row["UploadedByUserId"] = src.UploadedByUserId;
            row["UploadedAtUtc"] = src.UploadedAtUtc;
            SetAuditValues(row, src, utcNow);
            table.Rows.Add(row);
        }

        return table;
    }

    private static void AddAuditColumns(DataTable table)
    {
        table.Columns.Add("CreatedAtUtc", typeof(DateTimeOffset));
        table.Columns.Add("CreatedBy", typeof(string));
        table.Columns.Add("UpdatedAtUtc", typeof(DateTimeOffset));
        table.Columns.Add("UpdatedBy", typeof(string));
        table.Columns.Add("IsDeleted", typeof(bool));
        table.Columns.Add("DeletedAtUtc", typeof(DateTimeOffset));
        table.Columns.Add("DeletedBy", typeof(string));
    }

    private static void SetAuditValues(DataRow row, AuditableEntity source, DateTimeOffset utcNow)
    {
        row["CreatedAtUtc"] = utcNow;
        row["CreatedBy"] = (object?)source.CreatedBy ?? DBNull.Value;
        row["UpdatedAtUtc"] = utcNow;
        row["UpdatedBy"] = (object?)source.UpdatedBy ?? DBNull.Value;
        row["IsDeleted"] = false;
        row["DeletedAtUtc"] = DBNull.Value;
        row["DeletedBy"] = DBNull.Value;
    }
}
