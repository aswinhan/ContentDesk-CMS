namespace Modules.ContentCatalog.PublicApi;

public sealed record ContainerCatalogStatsDto(
    Guid ContainerId,
    int StaticTextCount,
    int SvgCount,
    int PendingLqaCount,
    int PublishedCount,
    int TotalTargetTranslations);

public sealed record EnvironmentCatalogStatsDto(
    Guid EnvironmentId,
    int StaticTextCount,
    int SvgCount,
    int BlockingRuleQaErrors);

public sealed record CatalogStaticTextValueReadDto(
    Guid ValueId,
    string LocaleCode,
    string ValueText,
    string Status,
    byte? ConfidenceScore,
    bool IsOutdated,
    int Version);

public sealed record CatalogStaticTextReadItemDto(
    Guid KeyId,
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    string KeyIdentifier,
    string FormatMode,
    int? MaxCharacterLimit,
    IReadOnlyList<CatalogStaticTextValueReadDto> Values);

public sealed record CatalogSvgVariantReadDto(
    string LocaleCode,
    string SanitizedSvgXml,
    string Sha256Checksum,
    int ByteSize);

public sealed record CatalogSvgReadItemDto(
    Guid KeyId,
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    string KeyIdentifier,
    string? Description,
    IReadOnlyList<CatalogSvgVariantReadDto> Variants);

public interface IContentCatalogReadApi
{
    Task<IReadOnlyDictionary<Guid, ContainerCatalogStatsDto>> GetContainerStatsAsync(
        IEnumerable<Guid> containerIds,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<Guid, EnvironmentCatalogStatsDto>> GetEnvironmentStatsAsync(
        IEnumerable<Guid> environmentIds,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<CatalogStaticTextReadItemDto>> GetContainerStaticTextForDeliveryAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<CatalogSvgReadItemDto>> GetContainerSvgsForDeliveryAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default);
}
