namespace Modules.SystemOperations.Domain.Entities;

public enum BackupRecordType
{
    Manual = 0,
    AutoDaily = 1,
    AutoWeekly = 2,
    Restore = 3
}

public enum BackupRecordStatus
{
    Completed = 0,
    Failed = 1,
    InProgress = 2
}

public sealed class DatabaseBackupRecord : Entity
{
    private DatabaseBackupRecord()
    {
    }

    public BackupRecordType BackupType { get; private set; }
    public string FileName { get; private set; } = string.Empty;
    public string FilePath { get; private set; } = string.Empty;
    public long SizeBytes { get; private set; }
    public string CompressionAlgorithm { get; private set; } = "ZSTD";
    public Guid? InitiatedByUserId { get; private set; }
    public string NotesOrReason { get; private set; } = string.Empty;
    public BackupRecordStatus Status { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static DatabaseBackupRecord Create(
        Guid id,
        BackupRecordType backupType,
        string fileName,
        string filePath,
        long sizeBytes,
        string compressionAlgorithm,
        Guid? initiatedByUserId,
        string notesOrReason,
        BackupRecordStatus status,
        DateTimeOffset createdAtUtc)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(fileName);
        Guard.AgainstNullOrWhiteSpace(filePath);

        return new DatabaseBackupRecord
        {
            Id = id,
            BackupType = backupType,
            FileName = fileName.Trim(),
            FilePath = filePath.Trim(),
            SizeBytes = Math.Max(0, sizeBytes),
            CompressionAlgorithm = string.IsNullOrWhiteSpace(compressionAlgorithm) ? "None" : compressionAlgorithm.Trim(),
            InitiatedByUserId = initiatedByUserId,
            NotesOrReason = string.IsNullOrWhiteSpace(notesOrReason) ? string.Empty : notesOrReason.Trim()[..Math.Min(1000, notesOrReason.Trim().Length)],
            Status = status,
            CreatedAtUtc = createdAtUtc.ToUniversalTime()
        };
    }

    public string ComputeDeterministicSha256Hex()
    {
        var canonical = $"{Id:N}|{FileName}|{SizeBytes}|{CompressionAlgorithm}|{CreatedAtUtc:O}";
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexStringLower(hash);
    }
}