namespace Modules.SystemOperations.Domain.Entities;

public enum BackupFrequency
{
    Daily = 0,
    Weekly = 1
}

public sealed class DatabaseBackupSchedule : Entity
{
    public static readonly Guid WellKnownId = Guid.Parse("80000000-0000-0000-0000-000000000001");

    private DatabaseBackupSchedule()
    {
    }

    public bool IsEnabled { get; private set; }
    public BackupFrequency Frequency { get; private set; }
    public TimeOnly RunTimeLocal { get; private set; }
    public string TimeZoneId { get; private set; } = "Asia/Kolkata";
    public byte? DayOfWeek { get; private set; }
    public int RetentionCount { get; private set; }
    public bool UseCompression { get; private set; }
    public string CompressionAlgorithm { get; private set; } = "ZSTD";
    public string BackupDirectory { get; private set; } = "/var/backups/contentdesk";
    public DateTimeOffset? LastRunAtUtc { get; private set; }
    public DateTimeOffset? NextRunAtUtc { get; private set; }

    public static DatabaseBackupSchedule CreateDefault(
        string backupDirectory,
        DateTimeOffset utcNow)
    {
        Guard.AgainstNullOrWhiteSpace(backupDirectory);

        var runTime = new TimeOnly(2, 0, 0);
        const string timeZoneId = "Asia/Kolkata";
        var nextRunAtUtc = Services.BackupScheduleCalculator.ComputeNextRunAtUtc(
            utcNow,
            BackupFrequency.Daily,
            runTime,
            timeZoneId,
            null);

        return new DatabaseBackupSchedule
        {
            Id = WellKnownId,
            IsEnabled = true,
            Frequency = BackupFrequency.Daily,
            RunTimeLocal = runTime,
            TimeZoneId = timeZoneId,
            DayOfWeek = null,
            RetentionCount = 7,
            UseCompression = true,
            CompressionAlgorithm = "ZSTD",
            BackupDirectory = backupDirectory.Trim(),
            LastRunAtUtc = null,
            NextRunAtUtc = nextRunAtUtc
        };
    }

    public void UpdateSchedule(
        bool isEnabled,
        BackupFrequency frequency,
        TimeOnly runTimeLocal,
        string timeZoneId,
        DayOfWeek? dayOfWeek,
        int retentionCount,
        bool useCompression,
        string backupDirectory,
        DateTimeOffset utcNow)
    {
        Guard.AgainstNullOrWhiteSpace(timeZoneId);
        Guard.AgainstNullOrWhiteSpace(backupDirectory);

        IsEnabled = isEnabled;
        Frequency = frequency;
        RunTimeLocal = runTimeLocal;
        TimeZoneId = timeZoneId.Trim();
        DayOfWeek = frequency == BackupFrequency.Weekly
            ? (byte)(dayOfWeek ?? System.DayOfWeek.Sunday)
            : null;
        RetentionCount = Math.Clamp(retentionCount, 1, 365);
        UseCompression = useCompression;
        CompressionAlgorithm = useCompression ? "ZSTD" : "None";
        BackupDirectory = backupDirectory.Trim();
        NextRunAtUtc = isEnabled
            ? Services.BackupScheduleCalculator.ComputeNextRunAtUtc(
                utcNow,
                Frequency,
                RunTimeLocal,
                TimeZoneId,
                DayOfWeek.HasValue ? (DayOfWeek)DayOfWeek.Value : null)
            : null;
    }

    public void UpdateBackupDirectory(string backupDirectory)
    {
        Guard.AgainstNullOrWhiteSpace(backupDirectory);
        BackupDirectory = backupDirectory.Trim();
    }

    public void RecordExecution(DateTimeOffset executedAtUtc)
    {
        var utc = executedAtUtc.ToUniversalTime();
        LastRunAtUtc = utc;
        NextRunAtUtc = IsEnabled
            ? Services.BackupScheduleCalculator.ComputeNextRunAtUtc(
                utc,
                Frequency,
                RunTimeLocal,
                TimeZoneId,
                DayOfWeek.HasValue ? (DayOfWeek)DayOfWeek.Value : null)
            : null;
    }
}