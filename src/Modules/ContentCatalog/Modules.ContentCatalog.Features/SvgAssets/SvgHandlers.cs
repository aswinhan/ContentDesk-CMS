namespace Modules.ContentCatalog.Features.SvgAssets;

public sealed class CreateSvgValidator : AbstractValidator<CreateSvgCommand>
{
    public CreateSvgValidator()
    {
        RuleFor(c => c.TargetProjectId).NotEmpty();
        RuleFor(c => c.TargetEnvironmentId).NotEmpty();
        RuleFor(c => c.ContainerId).NotEmpty();
        RuleFor(c => c.KeyPath).NotEmpty().MinimumLength(3).MaximumLength(256);
        RuleFor(c => c.RawSvgXml).NotEmpty();
    }
}

public sealed class UpsertLocaleSvgValidator : AbstractValidator<UpsertLocaleSvgCommand>
{
    public UpsertLocaleSvgValidator()
    {
        RuleFor(c => c.TargetProjectId).NotEmpty();
        RuleFor(c => c.TargetEnvironmentId).NotEmpty();
        RuleFor(c => c.ContainerId).NotEmpty();
        RuleFor(c => c.KeyId).NotEmpty();
        RuleFor(c => c.LocaleCode).NotEmpty().MaximumLength(16);
        RuleFor(c => c.RawSvgXml).NotEmpty();
    }
}

public sealed class SoftDeleteSvgValidator : AbstractValidator<SoftDeleteSvgCommand>
{
    public SoftDeleteSvgValidator()
    {
        RuleFor(c => c.TargetProjectId).NotEmpty();
        RuleFor(c => c.TargetEnvironmentId).NotEmpty();
        RuleFor(c => c.ContainerId).NotEmpty();
        RuleFor(c => c.KeyId).NotEmpty();
        RuleFor(c => c.MandatoryReason).NotEmpty().MaximumLength(1000);
    }
}

internal sealed class ListSvgsHandler(ISvgCatalogService service)
    : IQueryHandler<ListSvgsQuery, SvgAssetsListResponseDto>
{
    public Task<Result<SvgAssetsListResponseDto>> Handle(ListSvgsQuery query, CancellationToken ct) =>
        service.ListSvgsAsync(query.TargetProjectId, query.TargetEnvironmentId, query.ContainerId, query.Search, query.Filter, ct);
}

internal sealed class GetSvgDetailHandler(ISvgCatalogService service)
    : IQueryHandler<GetSvgDetailQuery, SvgDetailResponseDto>
{
    public Task<Result<SvgDetailResponseDto>> Handle(GetSvgDetailQuery query, CancellationToken ct) =>
        service.GetSvgDetailAsync(query.TargetProjectId, query.TargetEnvironmentId, query.ContainerId, query.KeyId, ct);
}

internal sealed class CreateSvgHandler(ISvgCatalogService service)
    : ICommandHandler<CreateSvgCommand, SvgAssetDto>
{
    public Task<Result<SvgAssetDto>> Handle(CreateSvgCommand cmd, CancellationToken ct) =>
        service.CreateSvgAsync(
            cmd.TargetProjectId, cmd.TargetEnvironmentId, cmd.ContainerId,
            cmd.KeyPath, cmd.Title, cmd.RawSvgXml, cmd.FileName, cmd.ContentType, cmd.MandatoryReason, ct);
}

internal sealed class ReplaceBaseSvgHandler(ISvgCatalogService service)
    : ICommandHandler<ReplaceBaseSvgCommand, SvgMutationResponseDto>
{
    public Task<Result<SvgMutationResponseDto>> Handle(ReplaceBaseSvgCommand cmd, CancellationToken ct) =>
        service.ReplaceBaseSvgAsync(
            cmd.TargetProjectId, cmd.TargetEnvironmentId, cmd.ContainerId,
            cmd.KeyId, cmd.Title, cmd.RawSvgXml, cmd.FileName, cmd.ContentType, cmd.MandatoryReason, ct);
}

internal sealed class UpsertLocaleSvgHandler(ISvgCatalogService service)
    : ICommandHandler<UpsertLocaleSvgCommand, SvgMutationResponseDto>
{
    public Task<Result<SvgMutationResponseDto>> Handle(UpsertLocaleSvgCommand cmd, CancellationToken ct) =>
        service.UpsertLocaleSvgAsync(
            cmd.TargetProjectId, cmd.TargetEnvironmentId, cmd.ContainerId,
            cmd.KeyId, cmd.LocaleCode, cmd.RawSvgXml, cmd.FileName, cmd.ContentType, cmd.MandatoryReason, ct);
}

internal sealed class SoftDeleteSvgHandler(ISvgCatalogService service)
    : ICommandHandler<SoftDeleteSvgCommand, bool>
{
    public async Task<Result<bool>> Handle(SoftDeleteSvgCommand cmd, CancellationToken ct)
    {
        var result = await service.SoftDeleteSvgAsync(
            cmd.TargetProjectId, cmd.TargetEnvironmentId, cmd.ContainerId, cmd.KeyId, cmd.MandatoryReason, ct);
        return result.IsSuccess ? Result.Success(true) : Result.Failure<bool>(result.Error);
    }
}
