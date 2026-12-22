namespace Modules.LocalizationAi.PublicApi;

public sealed record LqaReleaseReadinessResult(
    int PendingLqaCount,
    bool AllChangedStaticTextApproved);

public interface ILqaReleaseReadinessProvider
{
    Task<LqaReleaseReadinessResult> GetReadinessAsync(
        Guid projectId,
        Guid environmentId,
        CancellationToken cancellationToken = default);
}