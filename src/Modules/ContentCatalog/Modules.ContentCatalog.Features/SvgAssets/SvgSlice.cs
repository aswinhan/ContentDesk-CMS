namespace Modules.ContentCatalog.Features.SvgAssets;

[RequirePermission(PermissionKey.SvgRead)]
public sealed record ListSvgsQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    string? Search,
    string? Filter) : IQuery<SvgAssetsListResponseDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.SvgRead)]
public sealed record GetSvgDetailQuery(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    Guid KeyId) : IQuery<SvgDetailResponseDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.SvgUpload)]
public sealed record CreateSvgCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    string KeyPath,
    string? Title,
    string RawSvgXml,
    string FileName,
    string? ContentType,
    string? MandatoryReason) : ICommand<SvgAssetDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.SvgUpload)]
public sealed record ReplaceBaseSvgCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    Guid KeyId,
    string? Title,
    string? RawSvgXml,
    string? FileName,
    string? ContentType,
    string? MandatoryReason) : ICommand<SvgMutationResponseDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.SvgUpload)]
public sealed record UpsertLocaleSvgCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    Guid KeyId,
    string LocaleCode,
    string RawSvgXml,
    string FileName,
    string? ContentType,
    string? MandatoryReason) : ICommand<SvgMutationResponseDto>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}

[RequirePermission(PermissionKey.StaticTextDelete)]
public sealed record SoftDeleteSvgCommand(
    Guid TargetProjectId,
    Guid TargetEnvironmentId,
    Guid ContainerId,
    Guid KeyId,
    string MandatoryReason) : ICommand<bool>, IScopedRequest
{
    public Guid? ProjectId => TargetProjectId;
    public Guid? EnvironmentId => TargetEnvironmentId;
}
