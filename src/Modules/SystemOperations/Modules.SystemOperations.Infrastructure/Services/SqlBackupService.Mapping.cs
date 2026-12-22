namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService
{
    private static IReadOnlyList<DatabaseBackupRecord> FilterRecords(
        List<DatabaseBackupRecord> records,
        string? typeFilter)
    {
        if (string.IsNullOrWhiteSpace(typeFilter) ||
            string.Equals(typeFilter.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            return records;
        }

        var normalized = typeFilter.Trim();
        if (string.Equals(normalized, "Automated", StringComparison.OrdinalIgnoreCase))
        {
            return records.Where(r => r.BackupType is BackupRecordType.AutoDaily or BackupRecordType.AutoWeekly).ToArray();
        }

        if (string.Equals(normalized, "Manual", StringComparison.OrdinalIgnoreCase))
        {
            return records.Where(r => r.BackupType == BackupRecordType.Manual).ToArray();
        }

        if (string.Equals(normalized, "Restore", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(normalized, "Restores", StringComparison.OrdinalIgnoreCase))
        {
            return records.Where(r => r.BackupType == BackupRecordType.Restore).ToArray();
        }

        return records;
    }

    private BackupScheduleDto MapScheduleDto(DatabaseBackupSchedule schedule) =>
        new(
            schedule.IsEnabled,
            schedule.Frequency.ToString(),
            BackupScheduleCalculator.FormatRunTimeIst(schedule.RunTimeLocal),
            schedule.DayOfWeek.HasValue ? ((DayOfWeek)schedule.DayOfWeek.Value).ToString() : "Sunday",
            schedule.RetentionCount,
            schedule.UseCompression,
            schedule.TimeZoneId,
            schedule.CompressionAlgorithm,
            schedule.LastRunAtUtc,
            schedule.IsEnabled
                ? schedule.NextRunAtUtc ?? BackupScheduleCalculator.ComputeNextRunAtUtc(
                    timeProvider.GetUtcNow(),
                    schedule.Frequency,
                    schedule.RunTimeLocal,
                    schedule.TimeZoneId,
                    schedule.DayOfWeek.HasValue ? (DayOfWeek)schedule.DayOfWeek.Value : null)
                : null);

    private static BackupRecordDto MapRecordDto(DatabaseBackupRecord record, string timeZoneId)
    {
        var timeZone = BackupScheduleCalculator.ResolveTimeZone(timeZoneId);
        var localCreated = TimeZoneInfo.ConvertTime(record.CreatedAtUtc, timeZone);
        var tzLabel = string.Equals(timeZoneId, "Asia/Kolkata", StringComparison.OrdinalIgnoreCase) ? "IST" : timeZone.Id;

        var typeLabel = record.BackupType switch
        {
            BackupRecordType.AutoDaily or BackupRecordType.AutoWeekly => "Automated",
            BackupRecordType.Restore => "Restore",
            _ => "Manual"
        };

        var compressionLabel = string.Equals(record.CompressionAlgorithm, "ZSTD", StringComparison.OrdinalIgnoreCase)
            ? "ZSTD (LEVEL=LOW)"
            : "Uncompressed";

        var statusLabel = record.BackupType == BackupRecordType.Restore ? "Completed" : "Verified";
        var sizeMb = record.SizeBytes > 0
            ? Math.Round(Math.Max(0.01, record.SizeBytes / (1024d * 1024d)), 2)
            : 0d;

        return new BackupRecordDto(
            record.Id,
            record.FileName,
            typeLabel,
            sizeMb,
            $"{localCreated:yyyy-MM-dd HH:mm:ss} {tzLabel}",
            compressionLabel,
            record.NotesOrReason,
            statusLabel,
            record.ComputeDeterministicSha256Hex());
    }

    private BackupKpisDto BuildKpis(
        List<DatabaseBackupRecord> allRecords,
        DatabaseBackupSchedule schedule)
    {
        var latestBackup = allRecords
            .FirstOrDefault(r => r.BackupType != BackupRecordType.Restore && r.Status == BackupRecordStatus.Completed);

        var timeZone = BackupScheduleCalculator.ResolveTimeZone(schedule.TimeZoneId);
        var nowLocal = TimeZoneInfo.ConvertTime(timeProvider.GetUtcNow(), timeZone);

        var lastSuccessLabel = "None";
        if (latestBackup is not null)
        {
            var backupLocal = TimeZoneInfo.ConvertTime(latestBackup.CreatedAtUtc, timeZone);
            lastSuccessLabel = backupLocal.Date == nowLocal.Date
                ? $"Today, {backupLocal:HH:mm}"
                : backupLocal.ToString("MMM dd, HH:mm", CultureInfo.InvariantCulture);
        }

        var latestSizeMb = latestBackup is not null && latestBackup.SizeBytes > 0
            ? Math.Round(Math.Max(0.01, latestBackup.SizeBytes / (1024d * 1024d)), 2)
            : 0d;

        var timeCompact = BackupScheduleCalculator.FormatRunTimeIst(schedule.RunTimeLocal)
            .Replace(" AM", string.Empty, StringComparison.Ordinal)
            .Replace(" PM", string.Empty, StringComparison.Ordinal);

        return new BackupKpisDto(
            lastSuccessLabel,
            latestSizeMb,
            $"{schedule.Frequency} • {timeCompact}",
            allRecords.Count);
    }
}