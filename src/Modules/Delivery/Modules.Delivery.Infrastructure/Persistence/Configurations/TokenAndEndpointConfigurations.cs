namespace Modules.Delivery.Infrastructure.Persistence.Configurations;

internal sealed class ApiAccessTokenConfiguration : IEntityTypeConfiguration<ApiAccessToken>
{
    public void Configure(EntityTypeBuilder<ApiAccessToken> builder)
    {
        builder.ToTable("ApiAccessTokens", DeliveryDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.Name).HasMaxLength(120).IsRequired();
        builder.Property(entity => entity.ProjectId).IsRequired();
        builder.Property(entity => entity.ScopeType)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();
        builder.Property(entity => entity.TargetEnvironmentId);
        builder.Property(entity => entity.EnvironmentNameSnapshot).HasMaxLength(64).IsRequired();
        builder.Property(entity => entity.AccessMode)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(entity => entity.TokenPrefix).HasMaxLength(16).IsRequired();
        builder.Property(entity => entity.MaskedPreview).HasMaxLength(40).IsRequired();
        builder.Property(entity => entity.TokenHash).HasColumnType("binary(32)").IsRequired();
        builder.Property(entity => entity.HitCount).IsRequired();
        builder.Property(entity => entity.LastUsedAtUtc);
        builder.Property(entity => entity.IsRevoked).IsRequired();
        builder.Property(entity => entity.RevokedAtUtc);
        builder.Property(entity => entity.CreatedByUserId);
        builder.Property(entity => entity.CreatedAtUtc).IsRequired();

        builder.HasIndex(entity => entity.TokenHash)
            .IsUnique()
            .HasDatabaseName("UX_ApiAccessTokens_TokenHash");

        builder.HasIndex(entity => new { entity.ProjectId, entity.IsRevoked })
            .HasDatabaseName("IX_ApiAccessTokens_Project_IsRevoked");
    }
}

internal sealed class WebhookEndpointConfiguration : IEntityTypeConfiguration<WebhookEndpoint>
{
    public void Configure(EntityTypeBuilder<WebhookEndpoint> builder)
    {
        builder.ToTable("WebhookEndpoints", DeliveryDbContext.Schema);
        builder.HasKey(entity => entity.Id);

        builder.Property(entity => entity.ProjectId);
        builder.Property(entity => entity.EndpointUrl).HasMaxLength(500).IsRequired();
        builder.Property(entity => entity.EncryptedSigningSecret).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(entity => entity.MaskedSecret).HasMaxLength(64).IsRequired();
        builder.Property(entity => entity.SubscribedEventsJson)
            .HasColumnName("SubscribedEvents")
            .HasColumnType("json")
            .IsRequired();
        builder.Property(entity => entity.IsActive).IsRequired();
        builder.Property(entity => entity.UpdatedByUserId);
        builder.Property(entity => entity.UpdatedAtUtc).IsRequired();
    }
}
