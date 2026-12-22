namespace Modules.LocalizationAi.Features.LqaQueue;

[RequirePermission(PermissionKey.LqaReview)]
public sealed record GetLqaQueueQuery(
    string? Search,
    string? Filter,
    string? ProjectId,
    string? Locale,
    string? Sort) : IQuery<LqaQueueResponseDto>;

[RequirePermission(PermissionKey.LqaReview)]
public sealed record SaveLqaEditCommand(Guid ItemId, string TargetText) : ICommand<SaveLqaEditResponseDto>;

[RequirePermission(PermissionKey.LqaApprove)]
public sealed record ApproveLqaItemCommand(Guid ItemId, string? TargetText) : ICommand<ApproveLqaItemResponseDto>;

[RequirePermission(PermissionKey.LqaApprove)]
public sealed record RejectLqaItemCommand(Guid ItemId, string Reason) : ICommand<RejectLqaItemResponseDto>;

[RequirePermission(PermissionKey.LqaApprove)]
public sealed record ApprovePassingLqaCommand : ICommand<ApprovePassingLqaResponseDto>;

public sealed class SaveLqaEditValidator : AbstractValidator<SaveLqaEditCommand>
{
    public SaveLqaEditValidator()
    {
        RuleFor(command => command.ItemId).NotEmpty();
        RuleFor(command => command.TargetText).NotNull();
    }
}

public sealed class RejectLqaItemValidator : AbstractValidator<RejectLqaItemCommand>
{
    public RejectLqaItemValidator()
    {
        RuleFor(command => command.ItemId).NotEmpty();
        RuleFor(command => command.Reason)
            .NotEmpty().WithMessage("Rejection reason is required.")
            .MaximumLength(1000);
    }
}

internal sealed class GetLqaQueueHandler(ILqaQueueService service)
    : IQueryHandler<GetLqaQueueQuery, LqaQueueResponseDto>
{
    public async Task<Result<LqaQueueResponseDto>> Handle(GetLqaQueueQuery query, CancellationToken cancellationToken) =>
        Result.Success(await service.GetQueueAsync(query.Search, query.Filter, query.ProjectId, query.Locale, query.Sort, cancellationToken));
}

internal sealed class SaveLqaEditHandler(ILqaQueueService service)
    : ICommandHandler<SaveLqaEditCommand, SaveLqaEditResponseDto>
{
    public Task<Result<SaveLqaEditResponseDto>> Handle(SaveLqaEditCommand command, CancellationToken cancellationToken) =>
        service.SaveEditAsync(command.ItemId, command.TargetText, cancellationToken);
}

internal sealed class ApproveLqaItemHandler(ILqaQueueService service)
    : ICommandHandler<ApproveLqaItemCommand, ApproveLqaItemResponseDto>
{
    public Task<Result<ApproveLqaItemResponseDto>> Handle(ApproveLqaItemCommand command, CancellationToken cancellationToken) =>
        service.ApproveAsync(command.ItemId, command.TargetText, cancellationToken);
}

internal sealed class RejectLqaItemHandler(ILqaQueueService service)
    : ICommandHandler<RejectLqaItemCommand, RejectLqaItemResponseDto>
{
    public Task<Result<RejectLqaItemResponseDto>> Handle(RejectLqaItemCommand command, CancellationToken cancellationToken) =>
        service.RejectAsync(command.ItemId, command.Reason, cancellationToken);
}

internal sealed class ApprovePassingLqaHandler(ILqaQueueService service)
    : ICommandHandler<ApprovePassingLqaCommand, ApprovePassingLqaResponseDto>
{
    public Task<Result<ApprovePassingLqaResponseDto>> Handle(ApprovePassingLqaCommand command, CancellationToken cancellationToken) =>
        service.ApproveAllPassingAsync(cancellationToken);
}

internal sealed class LqaQueueEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/lqa/queue", async (
            string? search, string? filter, string? projectId, string? locale, string? sort,
            ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetLqaQueueQuery(search, filter, projectId, locale, sort), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");

        app.MapPut("/lqa/queue/{itemId:guid}", async (Guid itemId, SaveLqaEditRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new SaveLqaEditCommand(itemId, request.TargetText), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");

        app.MapPost("/lqa/queue/{itemId:guid}/approve", async (Guid itemId, ApproveLqaItemRequest? request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new ApproveLqaItemCommand(itemId, request?.TargetText), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");

        app.MapPost("/lqa/queue/{itemId:guid}/reject", async (Guid itemId, RejectLqaItemRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new RejectLqaItemCommand(itemId, request.Reason), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");

        app.MapPost("/lqa/queue/approve-passing", async (ISender sender, CancellationToken ct) =>
            (await sender.Send(new ApprovePassingLqaCommand(), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");
    }
}
