namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed class RealLqaReleaseReadinessProvider(
    IContentCatalogAiApi catalogAiApi) : ILqaReleaseReadinessProvider
{
    public async Task<LqaReleaseReadinessResult> GetReadinessAsync(
        Guid projectId,
        Guid environmentId,
        CancellationToken cancellationToken = default)
    {
        var pendingCount = await catalogAiApi.GetEnvironmentLqaPendingCountAsync(
            projectId, environmentId, cancellationToken);

        return new LqaReleaseReadinessResult(
            PendingLqaCount: pendingCount,
            AllChangedStaticTextApproved: pendingCount == 0);
    }
}
