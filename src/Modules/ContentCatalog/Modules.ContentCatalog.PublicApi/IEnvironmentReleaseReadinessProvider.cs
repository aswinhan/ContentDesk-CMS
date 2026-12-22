namespace Modules.ContentCatalog.PublicApi;

public sealed record EnvironmentReleaseReadinessResult(
    int RuleQaBlockingErrorCount,
    int UncoveredEnUsKeyCount,
    int SanitizedSvgCount,
    int ContainerCount,
    int StaticTextCount,
    int SvgCount);

public interface IEnvironmentReleaseReadinessProvider
{
    Task<EnvironmentReleaseReadinessResult> GetReadinessAsync(
        Guid projectId,
        Guid environmentId,
        CancellationToken cancellationToken = default);
}