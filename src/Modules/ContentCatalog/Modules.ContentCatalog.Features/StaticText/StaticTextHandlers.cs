namespace Modules.ContentCatalog.Features.StaticText;

internal sealed class GetContainerWorkspaceHandler(IStaticTextCatalogService service)
    : IQueryHandler<GetContainerWorkspaceQuery, ContainerWorkspaceResponseDto>
{
    public Task<Result<ContainerWorkspaceResponseDto>> Handle(GetContainerWorkspaceQuery query, CancellationToken ct) =>
        service.GetContainerWorkspaceAsync(query.TargetProjectId, query.TargetEnvironmentId, query.ContainerId, ct);
}

internal sealed class ListStaticTextsHandler(IStaticTextCatalogService service)
    : IQueryHandler<ListStaticTextsQuery, StaticTextListResponseDto>
{
    public Task<Result<StaticTextListResponseDto>> Handle(ListStaticTextsQuery query, CancellationToken ct) =>
        service.ListStaticTextsAsync(
            query.TargetProjectId, query.TargetEnvironmentId, query.ContainerId,
            query.Search, query.Status, query.Locale, query.Cursor, query.Limit, ct);
}

internal sealed class CheckStaticTextKeyHandler(IStaticTextCatalogService service)
    : IQueryHandler<CheckStaticTextKeyQuery, CheckKeyAvailabilityDto>
{
    public async Task<Result<CheckKeyAvailabilityDto>> Handle(CheckStaticTextKeyQuery query, CancellationToken ct) =>
        Result.Success(await service.CheckKeyAvailabilityAsync(query.ContainerId, query.KeyPath, ct));
}

internal sealed class GetStaticTextDetailHandler(IStaticTextCatalogService service)
    : IQueryHandler<GetStaticTextDetailQuery, StaticTextDetailResponseDto>
{
    public Task<Result<StaticTextDetailResponseDto>> Handle(GetStaticTextDetailQuery query, CancellationToken ct) =>
        service.GetStaticTextDetailAsync(query.TargetProjectId, query.TargetEnvironmentId, query.ContainerId, query.KeyId, ct);
}

internal sealed class GetStaticTextHistoryHandler(IStaticTextCatalogService service)
    : IQueryHandler<GetStaticTextHistoryQuery, IReadOnlyList<StaticTextVersionDto>>
{
    public Task<Result<IReadOnlyList<StaticTextVersionDto>>> Handle(GetStaticTextHistoryQuery query, CancellationToken ct) =>
        service.GetHistoryAsync(query.TargetProjectId, query.TargetEnvironmentId, query.ContainerId, query.KeyId, ct);
}

internal sealed class CreateStaticTextHandler(IStaticTextCatalogService service)
    : ICommandHandler<CreateStaticTextCommand, SaveStaticTextResultDto>
{
    public Task<Result<SaveStaticTextResultDto>> Handle(CreateStaticTextCommand command, CancellationToken ct) =>
        service.CreateStaticTextAsync(
            new CreateOrUpdateStaticTextInput(
                command.TargetProjectId, command.TargetEnvironmentId, command.ContainerId, null,
                command.KeyPath, command.EnUsValue, command.TranslatorNotes, command.FormatMode,
                command.MaxLength, command.Translations, command.SendToLqa, command.MandatoryReason),
            ct);
}

internal sealed class UpdateStaticTextHandler(IStaticTextCatalogService service)
    : ICommandHandler<UpdateStaticTextCommand, SaveStaticTextResultDto>
{
    public Task<Result<SaveStaticTextResultDto>> Handle(UpdateStaticTextCommand command, CancellationToken ct) =>
        service.UpdateStaticTextAsync(
            new CreateOrUpdateStaticTextInput(
                command.TargetProjectId, command.TargetEnvironmentId, command.ContainerId, command.KeyId,
                command.KeyPath, command.EnUsValue, command.TranslatorNotes, command.FormatMode,
                command.MaxLength, command.Translations, command.SendToLqa, command.MandatoryReason),
            ct);
}

internal sealed class SoftDeleteStaticTextHandler(IStaticTextCatalogService service)
    : ICommandHandler<SoftDeleteStaticTextCommand, bool>
{
    public async Task<Result<bool>> Handle(SoftDeleteStaticTextCommand command, CancellationToken ct)
    {
        var result = await service.SoftDeleteStaticTextAsync(
            command.TargetProjectId, command.TargetEnvironmentId, command.ContainerId, command.KeyId, command.MandatoryReason, ct);
        return result.IsSuccess ? Result.Success(true) : Result.Failure<bool>(result.Error);
    }
}

internal sealed class SoftDeleteBatchHandler(IStaticTextCatalogService service)
    : ICommandHandler<SoftDeleteBatchCommand, SoftDeleteBatchResultDto>
{
    public Task<Result<SoftDeleteBatchResultDto>> Handle(SoftDeleteBatchCommand command, CancellationToken ct) =>
        service.SoftDeleteBatchAsync(
            command.TargetProjectId, command.TargetEnvironmentId, command.ContainerId, command.KeyIds, command.MandatoryReason, ct);
}
