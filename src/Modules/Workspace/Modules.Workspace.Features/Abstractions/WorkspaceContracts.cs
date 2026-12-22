namespace Modules.Workspace.Features.Abstractions;

public sealed record SegmentBreakdownDto(int PublishedPct, int ApprovedPct, int DraftPct);

public sealed record ProjectDto(
    string Id,
    string Slug,
    string Name,
    string Description,
    string ActiveProdEnvId,
    string ActiveProdLabel,
    int EnvCount,
    int StaticTextCount,
    int SvgCount,
    int LocaleCount,
    int CompletionPct,
    SegmentBreakdownDto SegmentBreakdown,
    int PendingLqaCount,
    IReadOnlyList<string> Contributors,
    string IconName,
    string SlotColor);

public sealed record CheckNameDto(bool Available, string NormalizedSlug);

public sealed record CheckEnvironmentNameDto(bool Available, string NormalizedName);

public sealed record DuplicateProjectResultDto(string JobId, string ProjectId);

public sealed record EnvironmentDto(
    string Id,
    string ProjectId,
    string Name,
    bool IsActiveProduction,
    bool IsCloning,
    string ClonedFrom,
    int ContainerCount,
    int KeyCount,
    int SvgCount,
    string StatusKind,
    string StatusLabel,
    int PendingChecksErrors,
    string UpdatedAt);

public sealed record CreateEnvironmentResultDto(string JobId, EnvironmentDto Environment);

public sealed record PreFlightCheckItemDto(
    string Id,
    string Label,
    bool Passed,
    string Detail);

public sealed record PreFlightPayloadBreakdownDto(
    int Containers,
    int StaticTextDelta,
    int SvgKeysDelta,
    int ActiveWebhooks);

public sealed record PreFlightReadinessDto(
    bool IsReady,
    string ProjectId,
    string ProjectName,
    string? CurrentProdEnvironmentId,
    string? CurrentProdName,
    string TargetEnvironmentId,
    string TargetName,
    IReadOnlyList<PreFlightCheckItemDto> Checks,
    PreFlightPayloadBreakdownDto PayloadBreakdown);

public sealed record ContainerSegmentBreakdownDto(int PublishedPct, int ReviewPct, int FallbackPct);

public sealed record ContainerDto(
    string Id,
    string ProjectId,
    string EnvironmentId,
    string Slug,
    string Name,
    string Description,
    int StaticTextCount,
    int SvgCount,
    int PendingLqa,
    int CompletionPct,
    ContainerSegmentBreakdownDto SegmentBreakdown,
    string SlotColor,
    string FocusType,
    string UpdatedAt);

public sealed record DuplicateContainerResultDto(string JobId, ContainerDto Container);

public sealed record SupportedLocaleDto(
    string Code,
    string Name,
    IReadOnlyList<string> FallbackChain,
    bool IsBase,
    bool IsActive);

public sealed record SupportedLocaleInputDto(
    string Code,
    string Name,
    IReadOnlyList<string> FallbackChain,
    bool IsActive);

public sealed record DashboardAuditPreviewDto(
    string Id,
    string Timestamp,
    string ActorName,
    string ActorEmail,
    string Action,
    string ProjectId,
    string EnvironmentName,
    string TargetKey,
    string BeforeValue,
    string AfterValue,
    string Sha256Hash,
    string? HotfixReason);

public sealed record DashboardLqaPreviewDto(
    string Id,
    string ProjectId,
    string ProjectName,
    string ProjectSlot,
    string KeyPath,
    string Locale,
    string RuleQaLabel,
    string RuleQaStatus);

public sealed record DashboardSummaryDto(
    IReadOnlyList<DashboardLqaPreviewDto> LqaQueue,
    IReadOnlyList<DashboardAuditPreviewDto> RecentAudit,
    int RuleQaFlagsCount,
    int AiDraftsCount,
    int ActiveLocalesCount);