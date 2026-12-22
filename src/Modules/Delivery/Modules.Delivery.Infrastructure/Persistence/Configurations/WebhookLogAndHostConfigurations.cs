namespace Modules.Delivery.Infrastructure.Persistence.Configurations;

internal sealed class WebhookDeliveryLogConfiguration : IEntityTypeConfiguration<WebhookDeliveryLog>
{
    public void Configure(EntityTypeBuilder<WebhookDeliveryLog> builder)
    {
        builder.ToTable("WebhookDeliveryLogs", DeliveryDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.WebhookEndpointId).IsRequired();
        builder.Property(entity => entity.EventType).HasMaxLength(80).IsRequired();
        builder.Property(entity => entity.EndpointUrl).HasMaxLength(500).IsRequired();
        builder.Property(entity => entity.StatusCode).IsRequired();
        builder.Property(entity => entity.DurationMs).IsRequired();
        builder.Property(entity => entity.SignatureHeaderPreview).HasMaxLength(200).IsRequired();
        builder.Property(entity => entity.Succeeded).IsRequired();
        builder.Property(entity => entity.ErrorMessage).HasMaxLength(1000);
        builder.Property(entity => entity.AttemptCount).IsRequired();
        builder.Property(entity => entity.CreatedAtUtc).IsRequired();

        builder.HasIndex(entity => entity.CreatedAtUtc)
            .IsDescending()
            .HasDatabaseName("IX_WebhookDeliveryLogs_CreatedAtDesc");
    }
}

internal sealed class WebhookAllowedHostConfiguration : IEntityTypeConfiguration<WebhookAllowedHost>
{
    public void Configure(EntityTypeBuilder<WebhookAllowedHost> builder)
    {
        builder.ToTable("WebhookAllowedHosts", DeliveryDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.HostnamePattern).HasMaxLength(255).IsRequired();
        builder.Property(entity => entity.CreatedByUserId);
        builder.Property(entity => entity.CreatedAtUtc).IsRequired();

        builder.HasIndex(entity => entity.HostnamePattern)
            .IsUnique()
            .HasDatabaseName("UX_WebhookAllowedHosts_HostnamePattern");
    }
}
