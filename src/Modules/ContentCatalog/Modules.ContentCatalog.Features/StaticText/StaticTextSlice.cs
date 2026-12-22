namespace Modules.ContentCatalog.Features.StaticText;

[RequirePermission(PermissionKey.ContainerRead)]
public sealed record GetContainerWorkspaceQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId) : IQuery<ContainerWorkspaceResponseDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.StaticTextRead)]
public sealed record ListStaticTextsQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    string? Search,
    string? Status,
    string? Locale,
    string? Cursor,
    int Limit) : IQuery<StaticTextListResponseDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.StaticTextRead)]
public sealed record CheckStaticTextKeyQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    string KeyPath) : IQuery<CheckKeyAvailabilityDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.StaticTextRead)]
public sealed record GetStaticTextDetailQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    Guid KeyId) : IQuery<StaticTextDetailResponseDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.StaticTextRead)]
public sealed record GetStaticTextHistoryQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    Guid KeyId) : IQuery<IReadOnlyList<StaticTextVersionDto>>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

public sealed record SaveStaticTextRequest(
    string? KeyPath,
    string? EnUsValue,
    string? TranslatorNotes,
    string? FormatMode,
    int? MaxLength,
    Dictionary<string, StaticTextTranslationWriteModel>? Translations,
    bool SendToLqa,
    string? HotfixReason,
    string? MandatoryReason);

[RequirePermission(PermissionKey.StaticTextWrite)]
public sealed record CreateStaticTextCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    string KeyPath,
    string EnUsValue,
    string? TranslatorNotes,
    string FormatMode,
    int? MaxLength,
    IReadOnlyDictionary<string, StaticTextTranslationWriteModel>? Translations,
    bool SendToLqa,
    string? MandatoryReason) : ICommand<SaveStaticTextResultDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.StaticTextWrite)]
public sealed record UpdateStaticTextCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    Guid KeyId,
    string KeyPath,
    string EnUsValue,
    string? TranslatorNotes,
    string FormatMode,
    int? MaxLength,
    IReadOnlyDictionary<string, StaticTextTranslationWriteModel>? Translations,
    bool SendToLqa,
    string? MandatoryReason) : ICommand<SaveStaticTextResultDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

public sealed record SoftDeleteStaticTextRequest(string? Reason, string? MandatoryReason, string? HotfixReason);

[RequirePermission(PermissionKey.StaticTextDelete)]
public sealed record SoftDeleteStaticTextCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    Guid KeyId,
    string MandatoryReason) : ICommand<bool>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

public sealed record SoftDeleteBatchRequest(IReadOnlyList<Guid>? KeyIds, string? Reason, string? HotfixReason);

[RequirePermission(PermissionKey.StaticTextDelete)]
public sealed record SoftDeleteBatchCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    IReadOnlyList<Guid> KeyIds,
    string MandatoryReason) : ICommand<SoftDeleteBatchResultDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}
