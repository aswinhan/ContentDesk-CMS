namespace Modules.ContentCatalog.Domain.Entities;

public enum ExcelImportBatchStatus
{
    Analyzed = 0,
    Committed = 1,
    Cancelled = 2
}

public enum ExcelConflictResolution
{
    Pending = 0,
    KeepDb = 1,
    OverwriteExcel = 2
}

public sealed class ExcelImportBatch : Entity
{
    private ExcelImportBatch()
    {
    }

    public Guid ProjectId { get; private set; }
    public Guid EnvironmentId { get; private set; }
    public Guid ContainerId { get; private set; }
    public string FileName { get; private set; } = string.Empty;
    public int InsertedCount { get; private set; }
    public int SkippedCount { get; private set; }
    public int ConflictCount { get; private set; }
    public int DeletedCount { get; private set; }
    public ExcelImportBatchStatus Status { get; private set; }
    public Guid ImportedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static ExcelImportBatch Create(
        Guid id,
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string fileName,
        int insertedCount,
        int skippedCount,
        int conflictCount,
        Guid importedByUserId,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(projectId);
        Guard.AgainstDefaultGuid(environmentId);
        Guard.AgainstDefaultGuid(containerId);
        Guard.AgainstNullOrWhiteSpace(fileName);

        return new ExcelImportBatch
        {
            Id = id,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            ContainerId = containerId,
            FileName = fileName.Trim(),
            InsertedCount = insertedCount,
            SkippedCount = skippedCount,
            ConflictCount = conflictCount,
            DeletedCount = 0,
            Status = ExcelImportBatchStatus.Analyzed,
            ImportedByUserId = importedByUserId,
            CreatedAtUtc = utcNow
        };
    }

    public void MarkCommitted(int insertedCount)
    {
        InsertedCount = insertedCount;
        DeletedCount = 0;
        Status = ExcelImportBatchStatus.Committed;
    }
}

public sealed class ExcelImportConflict : Entity
{
    private ExcelImportConflict()
    {
    }

    public Guid BatchId { get; private set; }
    public Guid StaticTextKeyId { get; private set; }
    public string LocaleCode { get; private set; } = string.Empty;
    public string ExistingDbValue { get; private set; } = string.Empty;
    public string UploadedExcelValue { get; private set; } = string.Empty;
    public ExcelConflictResolution Resolution { get; private set; }

    public static ExcelImportConflict Create(
        Guid id,
        Guid batchId,
        Guid staticTextKeyId,
        string localeCode,
        string existingDbValue,
        string uploadedExcelValue)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(batchId);
        Guard.AgainstDefaultGuid(staticTextKeyId);
        Guard.AgainstNullOrWhiteSpace(localeCode);

        return new ExcelImportConflict
        {
            Id = id,
            BatchId = batchId,
            StaticTextKeyId = staticTextKeyId,
            LocaleCode = localeCode.Trim(),
            ExistingDbValue = existingDbValue ?? string.Empty,
            UploadedExcelValue = uploadedExcelValue ?? string.Empty,
            Resolution = ExcelConflictResolution.Pending
        };
    }

    public void Resolve(ExcelConflictResolution resolution) => Resolution = resolution;
}
