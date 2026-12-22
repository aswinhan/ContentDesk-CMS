namespace Modules.Delivery.Features.WebhookHosts;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record GetWebhookHostsQuery : IQuery<WebhookHostsResponseDto>;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record AddWebhookHostCommand(string Host) : ICommand<WebhookHostsResponseDto>;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record RemoveWebhookHostCommand(string Host) : ICommand<bool>;

public sealed class AddWebhookHostValidator : AbstractValidator<AddWebhookHostCommand>
{
    public AddWebhookHostValidator()
    {
        RuleFor(command => command.Host)
            .NotEmpty().WithMessage("Hostname pattern is required.")
            .MaximumLength(255)
            .Must(host => host.Trim().Contains('.', StringComparison.Ordinal))
            .WithMessage("Provide a valid hostname or wildcard pattern (e.g., hooks.abb.com or *.abb.com).");
    }
}

internal sealed class GetWebhookHostsHandler(IApiWebhooksService service)
    : IQueryHandler<GetWebhookHostsQuery, WebhookHostsResponseDto>
{
    public async Task<Result<WebhookHostsResponseDto>> Handle(GetWebhookHostsQuery query, CancellationToken cancellationToken) =>
        Result.Success(new WebhookHostsResponseDto(await service.GetAllowedHostsAsync(cancellationToken)));
}

internal sealed class AddWebhookHostHandler(IApiWebhooksService service)
    : ICommandHandler<AddWebhookHostCommand, WebhookHostsResponseDto>
{
    public Task<Result<WebhookHostsResponseDto>> Handle(AddWebhookHostCommand command, CancellationToken cancellationToken) =>
        service.AddAllowedHostAsync(command.Host, cancellationToken);
}

internal sealed class RemoveWebhookHostHandler(IApiWebhooksService service)
    : ICommandHandler<RemoveWebhookHostCommand, bool>
{
    public Task<Result<bool>> Handle(RemoveWebhookHostCommand command, CancellationToken cancellationToken) =>
        service.RemoveAllowedHostAsync(command.Host, cancellationToken);
}

internal sealed class WebhookHostsEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/admin/master-data/webhook-hosts", async (ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetWebhookHostsQuery(), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("DeliveryAdmin");

        app.MapPost("/admin/master-data/webhook-hosts", async (AddWebhookHostRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new AddWebhookHostCommand(request.Host), ct);
            return result.Match(dto => Results.Created("/api/v1/admin/master-data/webhook-hosts", dto), CustomResults.Problem);
        }).RequireAuthorization().WithTags("DeliveryAdmin");

        app.MapDelete("/admin/master-data/webhook-hosts/{host}", async (string host, ISender sender, CancellationToken ct) =>
            (await sender.Send(new RemoveWebhookHostCommand(Uri.UnescapeDataString(host)), ct))
                .Match(_ => Results.NoContent(), CustomResults.Problem))
            .RequireAuthorization().WithTags("DeliveryAdmin");
    }
}
