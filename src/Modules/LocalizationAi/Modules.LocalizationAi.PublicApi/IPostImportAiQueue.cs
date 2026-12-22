namespace Modules.LocalizationAi.PublicApi;

public sealed record PostImportAiQueueRequest(
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    Guid BatchId,
    IReadOnlyList<Guid> NewlyInsertedKeyIds,
    IReadOnlyList<string> TargetLocales,
    Guid? RequestedByUserId);

public sealed record PostImportAiQueueResult(
    string JobId,
    int QueuedSegments);

[SuppressMessage(
    "Naming",
    "CA1711:Identifiers should not have incorrect suffix",
    Justification = "M6 PublicApi contract name specified by architecture specification.")]
public interface IPostImportAiQueue
{
    Task<PostImportAiQueueResult> EnqueueBlankTargetTranslationAsync(
        PostImportAiQueueRequest request,
        CancellationToken cancellationToken = default);
}
