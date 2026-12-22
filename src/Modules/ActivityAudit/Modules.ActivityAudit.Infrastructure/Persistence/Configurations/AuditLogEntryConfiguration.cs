namespace Modules.ActivityAudit.Infrastructure.Persistence.Configurations;

internal sealed class AuditLogEntryConfiguration : IEntityTypeConfiguration<AuditLogEntry>
{
    public void Configure(EntityTypeBuilder<AuditLogEntry> builder)
    {
        builder.ToTable("AuditLogEntries", ActivityAuditDbContext.Schema);

        builder.HasKey(entry => entry.SequenceNumber)
            .IsClustered();

        builder.Property(entry => entry.SequenceNumber)
            .UseIdentityColumn(1, 1);

        builder.Property(entry => entry.EventId)
            .IsRequired();

        builder.HasIndex(entry => entry.EventId)
            .IsUnique();

        builder.Property(entry => entry.OccurredAtUtc)
            .IsRequired();

        builder.Property(entry => entry.ActorEmail)
            .HasMaxLength(256)
            .IsRequired();

        builder.Property(entry => entry.ActorName)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(entry => entry.ActorType)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(entry => entry.ProjectName)
            .HasMaxLength(120);

        builder.Property(entry => entry.EnvironmentName)
            .HasMaxLength(120);

        builder.Property(entry => entry.ActionType)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(entry => entry.TargetKey)
            .HasMaxLength(300)
            .IsRequired();

        builder.Property(entry => entry.CorrelationId)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(entry => entry.MandatoryReason)
            .HasMaxLength(500);

        builder.Property(entry => entry.BeforeAfterDiff)
            .HasColumnType("json")
            .IsRequired();

        builder.Property(entry => entry.PreviousHash)
            .HasColumnType("char(64)")
            .HasMaxLength(64)
            .IsFixedLength()
            .IsRequired();

        builder.Property(entry => entry.CurrentHash)
            .HasColumnType("char(64)")
            .HasMaxLength(64)
            .IsFixedLength()
            .IsRequired();

        builder.HasIndex(entry => new
        {
            entry.ProjectId,
            entry.EnvironmentId,
            entry.OccurredAtUtc,
            entry.SequenceNumber
        })
        .IsDescending(false, false, true, true)
        .HasDatabaseName("IX_AuditLogEntries_Scope_OccurredAt_Seq");
    }
}