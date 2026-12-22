namespace Modules.ContentCatalog.Domain.Entities;

public sealed class SvgImageKey : AuditableEntity
{
    private SvgImageKey()
    {
    }

    public Guid ProjectId { get; private set; }
    public Guid EnvironmentId { get; private set; }
    public Guid ContainerId { get; private set; }
    public string KeyIdentifier { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public byte[] RowVersion { get; private set; } = [];

    public static SvgImageKey Create(
        Guid id,
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string keyIdentifier,
        string? description,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(projectId);
        Guard.AgainstDefaultGuid(environmentId);
        Guard.AgainstDefaultGuid(containerId);
        Guard.AgainstNullOrWhiteSpace(keyIdentifier);

        return new SvgImageKey
        {
            Id = id,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            ContainerId = containerId,
            KeyIdentifier = keyIdentifier.Trim(),
            Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public void UpdateDescription(string? description, DateTimeOffset utcNow)
    {
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        UpdatedAtUtc = utcNow;
    }

    public void SoftDelete(string deletedBy, DateTimeOffset utcNow)
    {
        IsDeleted = true;
        DeletedBy = deletedBy;
        DeletedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
    }
}

public sealed class SvgImageVariant : AuditableEntity
{
    private SvgImageVariant()
    {
    }

    public Guid SvgImageKeyId { get; private set; }
    public Guid ProjectId { get; private set; }
    public Guid EnvironmentId { get; private set; }
    public string LocaleCode { get; private set; } = string.Empty;
    public string SanitizedSvgXml { get; private set; } = string.Empty;
    public string Sha256Checksum { get; private set; } = string.Empty;
    public int ByteSize { get; private set; }
    public string OriginalFileName { get; private set; } = string.Empty;
    public Guid UploadedByUserId { get; private set; }
    public DateTimeOffset UploadedAtUtc { get; private set; }

    public static SvgImageVariant Create(
        Guid id,
        Guid svgImageKeyId,
        Guid projectId,
        Guid environmentId,
        string localeCode,
        string sanitizedSvgXml,
        string sha256Checksum,
        int byteSize,
        string originalFileName,
        Guid uploadedByUserId,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(svgImageKeyId);
        Guard.AgainstDefaultGuid(projectId);
        Guard.AgainstDefaultGuid(environmentId);
        Guard.AgainstNullOrWhiteSpace(localeCode);
        Guard.AgainstNullOrWhiteSpace(sanitizedSvgXml);
        Guard.AgainstNullOrWhiteSpace(sha256Checksum);

        return new SvgImageVariant
        {
            Id = id,
            SvgImageKeyId = svgImageKeyId,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            LocaleCode = localeCode.Trim(),
            SanitizedSvgXml = sanitizedSvgXml,
            Sha256Checksum = sha256Checksum,
            ByteSize = byteSize,
            OriginalFileName = string.IsNullOrWhiteSpace(originalFileName) ? $"{localeCode}.svg" : originalFileName.Trim(),
            UploadedByUserId = uploadedByUserId,
            UploadedAtUtc = utcNow,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public void ReplaceContent(
        string sanitizedSvgXml,
        string sha256Checksum,
        int byteSize,
        string originalFileName,
        Guid uploadedByUserId,
        DateTimeOffset utcNow)
    {
        Guard.AgainstNullOrWhiteSpace(sanitizedSvgXml);
        Guard.AgainstNullOrWhiteSpace(sha256Checksum);

        SanitizedSvgXml = sanitizedSvgXml;
        Sha256Checksum = sha256Checksum;
        ByteSize = byteSize;
        OriginalFileName = string.IsNullOrWhiteSpace(originalFileName) ? OriginalFileName : originalFileName.Trim();
        UploadedByUserId = uploadedByUserId;
        UploadedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
    }

    public void SoftDelete(string deletedBy, DateTimeOffset utcNow)
    {
        IsDeleted = true;
        DeletedBy = deletedBy;
        DeletedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
    }
}
