namespace Modules.ContentCatalog.PublicApi;

public sealed record ContentCatalogCloneResult(
    int StaticTextKeysCopied,
    int StaticTextValuesCopied,
    int RevisionsCopied,
    int SvgKeysCopied,
    int SvgVariantsCopied);

public interface IContentCatalogCloner
{
    Task<ContentCatalogCloneResult> CloneEnvironmentContentAsync(
        Guid projectId,
        Guid sourceEnvironmentId,
        Guid targetEnvironmentId,
        IReadOnlyDictionary<Guid, Guid> containerIdMap,
        CancellationToken cancellationToken = default);

    Task<ContentCatalogCloneResult> CloneContainerContentAsync(
        Guid projectId,
        Guid environmentId,
        Guid sourceContainerId,
        Guid targetContainerId,
        CancellationToken cancellationToken = default);

    Task<ContentCatalogCloneResult> CloneProjectContentAsync(
        Guid sourceProjectId,
        Guid targetProjectId,
        IReadOnlyDictionary<Guid, Guid> environmentIdMap,
        IReadOnlyDictionary<Guid, Guid> containerIdMap,
        CancellationToken cancellationToken = default);
}
