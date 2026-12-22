namespace Modules.SystemOperations.Infrastructure.Persistence.Configurations;

internal static class SysOpsValueConverters
{
    public static readonly ValueConverter<DateTimeOffset, DateTime> UtcDateTimeConverter =
        new(
            value => value.ToUniversalTime().UtcDateTime,
            value => new DateTimeOffset(DateTime.SpecifyKind(value, DateTimeKind.Utc), TimeSpan.Zero));

    public static readonly ValueConverter<DateTimeOffset?, DateTime?> NullableUtcDateTimeConverter =
        new(
            value => value.HasValue ? value.Value.ToUniversalTime().UtcDateTime : null,
            value => value.HasValue
                ? new DateTimeOffset(DateTime.SpecifyKind(value.Value, DateTimeKind.Utc), TimeSpan.Zero)
                : null);
}

internal sealed class BackgroundJobConfiguration : IEntityTypeConfiguration<BackgroundJob>
{
    public void Configure(EntityTypeBuilder<BackgroundJob> builder)
    {
        builder.ToTable("BackgroundJobs", SystemOperationsDbContext.Schema);
        builder.HasKey(job => job.Id);

        builder.Property(job => job.JobType)
            .HasConversion<string>()
            .HasMaxLength(40)
            .IsRequired();

        builder.Property(job => job.Status)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();

        builder.Property(job => job.ProgressPercent)
            .HasColumnType("tinyint")
            .IsRequired();

        builder.Property(job => job.StageLabel)
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(job => job.PayloadSummaryJson)
            .HasColumnName("PayloadSummary")
            .HasColumnType("json")
            .IsRequired();

        builder.Property(job => job.ErrorDetails)
            .HasColumnType("nvarchar(max)");

        builder.Property(job => job.RequestedByUserId)
            .IsRequired();

        builder.Property(job => job.CreatedAtUtc)
            .HasColumnType("datetime2")
            .HasConversion(SysOpsValueConverters.UtcDateTimeConverter)
            .IsRequired();

        builder.Property(job => job.CompletedAtUtc)
            .HasColumnType("datetime2")
            .HasConversion(SysOpsValueConverters.NullableUtcDateTimeConverter);

        builder.HasIndex(job => new { job.RequestedByUserId, job.Status, job.CreatedAtUtc })
            .IsDescending(false, false, true)
            .HasDatabaseName("IX_BackgroundJobs_User_Status_Created");
    }
}

internal sealed class DatabaseBackupScheduleConfiguration : IEntityTypeConfiguration<DatabaseBackupSchedule>
{
    public void Configure(EntityTypeBuilder<DatabaseBackupSchedule> builder)
    {
        builder.ToTable("DatabaseBackupSchedules", SystemOperationsDbContext.Schema);
        builder.HasKey(schedule => schedule.Id);

        builder.Property(schedule => schedule.IsEnabled)
            .IsRequired();

        builder.Property(schedule => schedule.Frequency)
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(schedule => schedule.RunTimeLocal)
            .HasColumnType("time(0)")
            .IsRequired();

        builder.Property(schedule => schedule.TimeZoneId)
            .HasMaxLength(80)
            .IsRequired();

        builder.Property(schedule => schedule.DayOfWeek)
            .HasColumnType("tinyint");

        builder.Property(schedule => schedule.RetentionCount)
            .IsRequired();

        builder.Property(schedule => schedule.UseCompression)
            .IsRequired();

        builder.Property(schedule => schedule.CompressionAlgorithm)
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(schedule => schedule.BackupDirectory)
            .HasMaxLength(400)
            .IsRequired();

        builder.Property(schedule => schedule.LastRunAtUtc)
            .HasColumnType("datetime2")
            .HasConversion(SysOpsValueConverters.NullableUtcDateTimeConverter);

        builder.Property(schedule => schedule.NextRunAtUtc)
            .HasColumnType("datetime2")
            .HasConversion(SysOpsValueConverters.NullableUtcDateTimeConverter);
    }
}

internal sealed class DatabaseBackupRecordConfiguration : IEntityTypeConfiguration<DatabaseBackupRecord>
{
    public void Configure(EntityTypeBuilder<DatabaseBackupRecord> builder)
    {
        builder.ToTable("DatabaseBackupRecords", SystemOperationsDbContext.Schema);
        builder.HasKey(record => record.Id);

        builder.Property(record => record.BackupType)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();

        builder.Property(record => record.FileName)
            .HasMaxLength(128)
            .IsRequired();

        builder.Property(record => record.FilePath)
            .HasMaxLength(512)
            .IsRequired();

        builder.Property(record => record.SizeBytes)
            .IsRequired();

        builder.Property(record => record.CompressionAlgorithm)
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(record => record.NotesOrReason)
            .HasMaxLength(1000)
            .IsRequired();

        builder.Property(record => record.Status)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();

        builder.Property(record => record.CreatedAtUtc)
            .HasColumnType("datetime2")
            .HasConversion(SysOpsValueConverters.UtcDateTimeConverter)
            .IsRequired();

        builder.HasIndex(record => record.CreatedAtUtc)
            .IsDescending()
            .HasDatabaseName("IX_DatabaseBackupRecords_CreatedAtUtc");
    }
}