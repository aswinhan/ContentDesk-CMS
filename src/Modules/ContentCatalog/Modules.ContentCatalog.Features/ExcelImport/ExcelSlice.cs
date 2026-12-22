namespace Modules.ContentCatalog.Features.ExcelImport;

[RequirePermission(PermissionKey.ExportDownload)]
public sealed record DownloadExcelSampleQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    bool IncludeTargetValues) : IQuery<(byte[] Content, string FileName)>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.ExcelImport)]
public sealed record AnalyzeExcelUploadCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    string FileName,
    Stream FileStream,
    long FileSizeBytes) : ICommand<ExcelAnalyzeResponseDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.ExcelImport)]
public sealed record GetExcelBatchConflictsQuery(Guid BatchId)
    : IQuery<ExcelBatchConflictsResponseDto>;

public sealed record CommitExcelBatchRequest(
    IReadOnlyList<ExcelCommitResolutionItem>? Resolutions,
    bool AiAutoTranslate,
    IReadOnlyList<string>? SelectedLocales,
    string? HotfixReason,
    string? MandatoryReason);

[RequirePermission(PermissionKey.ExcelImport)]
public sealed record CommitExcelBatchCommand(
    Guid BatchId,
    IReadOnlyList<ExcelCommitResolutionItem> Resolutions,
    bool AiAutoTranslate,
    IReadOnlyList<string> SelectedLocales,
    string? HotfixReason) : ICommand<ExcelCommitResponseDto>;

public sealed class AnalyzeExcelUploadValidator : AbstractValidator<AnalyzeExcelUploadCommand>
{
    public AnalyzeExcelUploadValidator()
    {
        RuleFor(c => c.TargetProjectId).NotEmpty();
        RuleFor(c => c.TargetEnvironmentId).NotEmpty();
        RuleFor(c => c.ContainerId).NotEmpty();
        RuleFor(c => c.FileName).NotEmpty().MaximumLength(256);
    }
}

public sealed class CommitExcelBatchValidator : AbstractValidator<CommitExcelBatchCommand>
{
    public CommitExcelBatchValidator()
    {
        RuleFor(c => c.BatchId).NotEmpty();
    }
}

internal sealed class DownloadExcelSampleHandler(IExcelRoundtripService service)
    : IQueryHandler<DownloadExcelSampleQuery, (byte[] Content, string FileName)>
{
    public Task<Result<(byte[] Content, string FileName)>> Handle(DownloadExcelSampleQuery query, CancellationToken ct) =>
        service.GenerateSampleTemplateAsync(query.TargetProjectId, query.TargetEnvironmentId, query.ContainerId, query.IncludeTargetValues, ct);
}

internal sealed class AnalyzeExcelUploadHandler(IExcelRoundtripService service)
    : ICommandHandler<AnalyzeExcelUploadCommand, ExcelAnalyzeResponseDto>
{
    public Task<Result<ExcelAnalyzeResponseDto>> Handle(AnalyzeExcelUploadCommand command, CancellationToken ct) =>
        service.AnalyzeUploadAsync(
            command.TargetProjectId, command.TargetEnvironmentId, command.ContainerId,
            command.FileName, command.FileStream, command.FileSizeBytes, ct);
}

internal sealed class GetExcelBatchConflictsHandler(IExcelRoundtripService service)
    : IQueryHandler<GetExcelBatchConflictsQuery, ExcelBatchConflictsResponseDto>
{
    public Task<Result<ExcelBatchConflictsResponseDto>> Handle(GetExcelBatchConflictsQuery query, CancellationToken ct) =>
        service.GetBatchConflictsAsync(query.BatchId, ct);
}

internal sealed class CommitExcelBatchHandler(IExcelRoundtripService service)
    : ICommandHandler<CommitExcelBatchCommand, ExcelCommitResponseDto>
{
    public Task<Result<ExcelCommitResponseDto>> Handle(CommitExcelBatchCommand command, CancellationToken ct) =>
        service.CommitBatchAsync(
            command.BatchId, command.Resolutions, command.AiAutoTranslate, command.SelectedLocales, command.HotfixReason, ct);
}
