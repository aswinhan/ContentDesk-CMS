namespace Modules.SystemOperations.Infrastructure.Options;

public sealed class BackupStorageOptions
{
    public const string SectionName = "SysOps";

    public string? BackupDirectory { get; set; }
    public string? SqlServerBackupDirectory { get; set; }
    public long MaxRestoreUploadBytes { get; set; } = 512L * 1024L * 1024L;
    public int BackupCommandTimeoutSeconds { get; set; } = 300;
    public int SchedulerPollSeconds { get; set; } = 60;

    public bool HasExplicitHostBackupDirectory => !string.IsNullOrWhiteSpace(BackupDirectory);

    public string ResolveEffectiveHostDirectory()
    {
        if (!string.IsNullOrWhiteSpace(BackupDirectory))
        {
            return BackupDirectory.Trim();
        }

        if (OperatingSystem.IsLinux())
        {
            return "/var/backups/contentdesk";
        }

        return Path.Combine(Path.GetTempPath(), "ContentDesk", "backups");
    }

    public string ResolveEffectiveSqlServerDirectory()
    {
        if (!string.IsNullOrWhiteSpace(SqlServerBackupDirectory))
        {
            return SqlServerBackupDirectory.Trim();
        }

        return ResolveEffectiveHostDirectory();
    }
}