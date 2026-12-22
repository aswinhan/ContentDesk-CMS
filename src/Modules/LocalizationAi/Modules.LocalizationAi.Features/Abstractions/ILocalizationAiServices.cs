namespace Modules.LocalizationAi.Features.Abstractions;

public interface IAiProviderAdminService
{
    Task<AiProviderConfigDto> GetConfigAsync(CancellationToken cancellationToken = default);

    Task<Result<AiProviderConfigDto>> UpdateConfigAsync(
        UpdateAiProviderRequest request,
        CancellationToken cancellationToken = default);

    Task<Result<TestAiProviderResponseDto>> TestConnectionAsync(
        string? providerOverride,
        string? endpointUrlOverride,
        CancellationToken cancellationToken = default);
}

public interface IGlossaryAndTmService
{
    Task<Result<GlossaryListResponseDto>> GetGlossaryAsync(
        string? projectId,
        string? filter,
        string? search,
        CancellationToken cancellationToken = default);

    Task<Result<GlossaryEntryDto>> CreateGlossaryTermAsync(
        CreateGlossaryTermRequest request,
        CancellationToken cancellationToken = default);

    Task<Result<GlossaryEntryDto>> UpdateGlossaryTermAsync(
        Guid termId,
        UpdateGlossaryTermRequest request,
        CancellationToken cancellationToken = default);

    Task<Result<TmListResponseDto>> GetTranslationMemoryAsync(
        string? projectId,
        string? search,
        string? targetLocale,
        CancellationToken cancellationToken = default);
}

public interface IBatchAiTranslationService
{
    Task<Result<BatchAiStartResponseDto>> EnqueueBatchAsync(
        BatchAiRequest request,
        CancellationToken cancellationToken = default);
}

public interface ILqaQueueService
{
    Task<LqaQueueResponseDto> GetQueueAsync(
        string? search,
        string? filter,
        string? projectId,
        string? locale,
        string? sort,
        CancellationToken cancellationToken = default);

    Task<Result<SaveLqaEditResponseDto>> SaveEditAsync(
        Guid itemId,
        string targetText,
        CancellationToken cancellationToken = default);

    Task<Result<ApproveLqaItemResponseDto>> ApproveAsync(
        Guid itemId,
        string? targetText,
        CancellationToken cancellationToken = default);

    Task<Result<RejectLqaItemResponseDto>> RejectAsync(
        Guid itemId,
        string reason,
        CancellationToken cancellationToken = default);

    Task<Result<ApprovePassingLqaResponseDto>> ApproveAllPassingAsync(
        CancellationToken cancellationToken = default);
}
