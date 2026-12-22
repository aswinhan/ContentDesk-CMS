namespace Modules.Delivery.Features.ApiWebhooks;

[RequirePermission(PermissionKey.DeliveryView)]
public sealed record GetApiWebhooksQuery : IQuery<ApiWebhooksDashboardDto>;

[RequirePermission(PermissionKey.DeliveryView)]
public sealed record ProvisionTokenCommand(ProvisionTokenRequest Request)
    : ICommand<ProvisionTokenResponseDto>, IScopedRequest
{
    public Guid? ProjectId => Request.ProjectId;
    public Guid? EnvironmentId => null;
}

[RequirePermission(PermissionKey.DeliveryView)]
public sealed record RevokeTokenCommand(Guid TokenId) : ICommand<bool>;

[RequirePermission(PermissionKey.DeliveryView)]
public sealed record SaveWebhookCommand(SaveWebhookRequest Request) : ICommand<WebhookConfigDto>;

[RequirePermission(PermissionKey.DeliveryView)]
public sealed record PingWebhookCommand(string? EndpointUrl) : ICommand<WebhookDeliveryDto>;

public sealed class ProvisionTokenValidator : AbstractValidator<ProvisionTokenCommand>
{
    public ProvisionTokenValidator()
    {
        RuleFor(command => command.Request).NotNull();
        RuleFor(command => command.Request.Name).NotEmpty().MinimumLength(2).MaximumLength(120);
        RuleFor(command => command.Request.ProjectId).NotEmpty();
        RuleFor(command => command.Request.ScopeType).NotEmpty();
    }
}

public sealed class SaveWebhookValidator : AbstractValidator<SaveWebhookCommand>
{
    public SaveWebhookValidator()
    {
        RuleFor(command => command.Request).NotNull();
        RuleFor(command => command.Request.EndpointUrl)
            .NotEmpty()
            .Must(url => url.Trim().StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Webhook endpoint URL must use HTTPS (https://...).");
    }
}

internal sealed class GetApiWebhooksHandler(IApiWebhooksService service)
    : IQueryHandler<GetApiWebhooksQuery, ApiWebhooksDashboardDto>
{
    public async Task<Result<ApiWebhooksDashboardDto>> Handle(GetApiWebhooksQuery query, CancellationToken cancellationToken) =>
        Result.Success(await service.GetDashboardAsync(cancellationToken));
}

internal sealed class ProvisionTokenHandler(IApiWebhooksService service)
    : ICommandHandler<ProvisionTokenCommand, ProvisionTokenResponseDto>
{
    public Task<Result<ProvisionTokenResponseDto>> Handle(ProvisionTokenCommand command, CancellationToken cancellationToken) =>
        service.ProvisionTokenAsync(command.Request, cancellationToken);
}

internal sealed class RevokeTokenHandler(IApiWebhooksService service)
    : ICommandHandler<RevokeTokenCommand, bool>
{
    public Task<Result<bool>> Handle(RevokeTokenCommand command, CancellationToken cancellationToken) =>
        service.RevokeTokenAsync(command.TokenId, cancellationToken);
}

internal sealed class SaveWebhookHandler(IApiWebhooksService service)
    : ICommandHandler<SaveWebhookCommand, WebhookConfigDto>
{
    public Task<Result<WebhookConfigDto>> Handle(SaveWebhookCommand command, CancellationToken cancellationToken) =>
        service.SaveWebhookAsync(command.Request, cancellationToken);
}

internal sealed class PingWebhookHandler(IApiWebhooksService service)
    : ICommandHandler<PingWebhookCommand, WebhookDeliveryDto>
{
    public Task<Result<WebhookDeliveryDto>> Handle(PingWebhookCommand command, CancellationToken cancellationToken) =>
        service.PingWebhookAsync(command.EndpointUrl, cancellationToken);
}

internal sealed class ApiWebhooksEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/api-webhooks", async (ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetApiWebhooksQuery(), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Delivery");

        app.MapPost("/api-webhooks/tokens", async (ProvisionTokenRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new ProvisionTokenCommand(request), ct);
            return result.Match(dto => Results.Created($"/api/v1/api-webhooks/tokens/{dto.Token.Id}", dto), CustomResults.Problem);
        }).RequireAuthorization().WithTags("Delivery");

        app.MapDelete("/api-webhooks/tokens/{tokenId:guid}", async (Guid tokenId, ISender sender, CancellationToken ct) =>
            (await sender.Send(new RevokeTokenCommand(tokenId), ct)).Match(_ => Results.NoContent(), CustomResults.Problem))
            .RequireAuthorization().WithTags("Delivery");

        app.MapPut("/api-webhooks/webhook", async (SaveWebhookRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new SaveWebhookCommand(request), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Delivery");

        app.MapPost("/api-webhooks/webhook/ping", async (PingWebhookRequest? request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new PingWebhookCommand(request?.EndpointUrl), ct);
            return result.Match(dto => Results.Created($"/api/v1/api-webhooks/webhook/ping/{dto.Id}", dto), CustomResults.Problem);
        }).RequireAuthorization().WithTags("Delivery");
    }
}
