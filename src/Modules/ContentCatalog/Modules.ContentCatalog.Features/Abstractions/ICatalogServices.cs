namespace Modules.ContentCatalog.Features.Abstractions;

public sealed record StaticTextTranslationWriteModel(
    string Locale,
    string Value,
    string? Status,
    int? LqaConfidence);

public sealed record CreateOrUpdateStaticTextInput(
    Guid ProjectId,
    Guid EnvironmentId,
    Guid ContainerId,
    Guid? KeyId,
    string KeyPath,
    string EnUsValue,
    string? TranslatorNotes,
    string FormatMode,
    int? MaxLength,
    IReadOnlyDictionary<string, StaticTextTranslationWriteModel>? Translations,
    bool SendToLqa,
    string? MandatoryReason);

public interface IStaticTextCatalogService
{
    Task<Result<ContainerWorkspaceResponseDto>> GetContainerWorkspaceAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default);

    Task<Result<StaticTextListResponseDto>> ListStaticTextsAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string? search,
        string? status,
        string? locale,
        string? cursor,
        int limit,
        CancellationToken cancellationToken = default);

    Task<CheckKeyAvailabilityDto> CheckKeyAvailabilityAsync(
        Guid containerId,
        string keyPath,
        CancellationToken cancellationToken = default);

    Task<Result<StaticTextDetailResponseDto>> GetStaticTextDetailAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        CancellationToken cancellationToken = default);

    Task<Result<SaveStaticTextResultDto>> CreateStaticTextAsync(
        CreateOrUpdateStaticTextInput input,
        CancellationToken cancellationToken = default);

    Task<Result<SaveStaticTextResultDto>> UpdateStaticTextAsync(
        CreateOrUpdateStaticTextInput input,
        CancellationToken cancellationToken = default);

    Task<Result> SoftDeleteStaticTextAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        string mandatoryReason,
        CancellationToken cancellationToken = default);

    Task<Result<SoftDeleteBatchResultDto>> SoftDeleteBatchAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        IReadOnlyList<Guid> keyIds,
        string mandatoryReason,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<StaticTextVersionDto>>> GetHistoryAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        CancellationToken cancellationToken = default);
}

public interface ISvgCatalogService
{
    Task<Result<SvgAssetsListResponseDto>> ListSvgsAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string? search,
        string? filter,
        CancellationToken cancellationToken = default);

    Task<Result<SvgDetailResponseDto>> GetSvgDetailAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        CancellationToken cancellationToken = default);

    Task<Result<SvgAssetDto>> CreateSvgAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string keyPath,
        string? title,
        string rawSvgXml,
        string fileName,
        string? contentType,
        string? mandatoryReason,
        CancellationToken cancellationToken = default);

    Task<Result<SvgMutationResponseDto>> ReplaceBaseSvgAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        string? title,
        string? rawSvgXml,
        string? fileName,
        string? contentType,
        string? mandatoryReason,
        CancellationToken cancellationToken = default);

    Task<Result<SvgMutationResponseDto>> UpsertLocaleSvgAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        string localeCode,
        string rawSvgXml,
        string fileName,
        string? contentType,
        string? mandatoryReason,
        CancellationToken cancellationToken = default);

    Task<Result> SoftDeleteSvgAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        string mandatoryReason,
        CancellationToken cancellationToken = default);
}

public interface IExcelRoundtripService
{
    Task<Result<(byte[] Content, string FileName)>> GenerateSampleTemplateAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        bool includeTargetValues,
        CancellationToken cancellationToken = default);

    Task<Result<ExcelAnalyzeResponseDto>> AnalyzeUploadAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string fileName,
        Stream fileStream,
        long fileSizeBytes,
        CancellationToken cancellationToken = default);

    Task<Result<ExcelBatchConflictsResponseDto>> GetBatchConflictsAsync(
        Guid batchId,
        CancellationToken cancellationToken = default);

    Task<Result<ExcelCommitResponseDto>> CommitBatchAsync(
        Guid batchId,
        IReadOnlyList<ExcelCommitResolutionItem> resolutions,
        bool aiAutoTranslate,
        IReadOnlyList<string> selectedLocales,
        string? hotfixReason,
        CancellationToken cancellationToken = default);
}
