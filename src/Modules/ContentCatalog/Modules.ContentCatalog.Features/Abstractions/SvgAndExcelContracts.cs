using System.Text.Json.Serialization;

namespace Modules.ContentCatalog.Features.Abstractions;

public sealed record SvgAssetDto(
    string Id,
    string ProjectId,
    string EnvironmentId,
    string ContainerId,
    string KeyPath,
    string? Title,
    double SizeKb,
    bool UpdatedThisWeek,
    string Sha256,
    string EnUsSvg,
    IReadOnlyDictionary<string, string> LocaleSvgs,
    IReadOnlyList<string> LocalizedLocales,
    IReadOnlyList<string> FallbackLocales,
    string UpdatedAt);

public sealed record SvgFilterCountsDto(
    int All,
    [property: JsonPropertyName("fully_localized")] int FullyLocalized,
    [property: JsonPropertyName("partial_fallback")] int PartialFallback,
    [property: JsonPropertyName("updated_week")] int UpdatedWeek);

public sealed record SvgSummaryDto(
    int TotalSvgKeys,
    int LocalizedVariants,
    int FallbackCount,
    SvgFilterCountsDto FilterCounts);

public sealed record SvgAssetsListResponseDto(
    IReadOnlyList<SvgAssetDto> Items,
    int Total,
    SvgSummaryDto Summary);

public sealed record SvgLocaleMetaDto(
    double SizeKb,
    string UploadedBy,
    string UpdatedAt,
    string Sha256,
    string OriginalFileName);

public sealed record SvgDetailResponseDto(
    SvgAssetDto Asset,
    IReadOnlyList<string> TargetLocales,
    IReadOnlyDictionary<string, SvgLocaleMetaDto> LocaleMeta);

public sealed record SvgMutationResponseDto(
    SvgAssetDto Asset,
    string AuditHash);

public sealed record ExcelConflictDto(
    string Id,
    string StaticTextKeyId,
    string KeyPath,
    string Locale,
    string BeforeLabel,
    string AfterLabel,
    string ExistingValue,
    string IncomingValue,
    string ExistingDbValue,
    string UploadedExcelValue,
    string Resolution,
    int MaxLength,
    IReadOnlyList<string> SymbolsVerified,
    string DefaultDecision);

public sealed record ExcelBreakdownDto(
    int NewKeys,
    int IdenticalSkipped,
    int ModifiedConflicts,
    int DeletedCount);

public sealed record ExcelAnalyzeResponseDto(
    string BatchId,
    string SessionId,
    string FileName,
    string FileSizeLabel,
    int TotalRows,
    bool EnUsVerified,
    int InsertedCount,
    int SkippedCount,
    int ConflictCount,
    int DeletedCount,
    ExcelBreakdownDto Breakdown,
    int EstimatedCharsPerSegment,
    IReadOnlyList<ExcelConflictDto> Conflicts);

public sealed record ExcelBatchConflictsResponseDto(
    string BatchId,
    string FileName,
    string Status,
    int InsertedCount,
    int SkippedCount,
    int ConflictCount,
    int DeletedCount,
    IReadOnlyList<ExcelConflictDto> Conflicts);

public sealed record ExcelCommitResolutionItem(
    string Id,
    string? Decision);

public sealed record ExcelCommitResponseDto(
    string BatchId,
    int InsertedCount,
    int SkippedCount,
    int OverwrittenCount,
    int KeptDbCount,
    int DeletedCount,
    string? AiJobId,
    int AiQueuedSegments);
