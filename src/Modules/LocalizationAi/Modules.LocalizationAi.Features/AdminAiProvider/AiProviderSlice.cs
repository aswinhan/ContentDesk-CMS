namespace Modules.LocalizationAi.Features.AdminAiProvider;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record GetAiProviderQuery : IQuery<AiProviderConfigDto>;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record UpdateAiProviderCommand(UpdateAiProviderRequest Request) : ICommand<AiProviderConfigDto>;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record TestAiProviderCommand(string? Provider, string? EndpointUrl) : ICommand<TestAiProviderResponseDto>;

public sealed class UpdateAiProviderValidator : AbstractValidator<UpdateAiProviderCommand>
{
    public UpdateAiProviderValidator()
    {
        RuleFor(command => command.Request).NotNull();
        When(command => command.Request is not null, () =>
        {
            RuleFor(command => command.Request.Provider).MaximumLength(50);
            RuleFor(command => command.Request.ModelDeployment).MaximumLength(120);
            RuleFor(command => command.Request.EndpointUrl).MaximumLength(500);
            RuleFor(command => command.Request.RawApiKey).MaximumLength(500);
            RuleFor(command => command.Request.RegisterTone).MaximumLength(100);
            RuleFor(command => command.Request.Temperature)
                .Must(value => string.IsNullOrWhiteSpace(value) ||
                               (decimal.TryParse(value, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var parsed) &&
                                parsed >= 0m && parsed <= 1m))
                .WithMessage("Temperature must be a decimal between 0.0 and 1.0.");
        });
    }
}

public sealed class TestAiProviderValidator : AbstractValidator<TestAiProviderCommand>
{
    public TestAiProviderValidator()
    {
        RuleFor(command => command.Provider).MaximumLength(50);
        RuleFor(command => command.EndpointUrl).MaximumLength(500);
    }
}

internal sealed class GetAiProviderHandler(IAiProviderAdminService service)
    : IQueryHandler<GetAiProviderQuery, AiProviderConfigDto>
{
    public async Task<Result<AiProviderConfigDto>> Handle(GetAiProviderQuery query, CancellationToken cancellationToken) =>
        Result.Success(await service.GetConfigAsync(cancellationToken));
}

internal sealed class UpdateAiProviderHandler(IAiProviderAdminService service)
    : ICommandHandler<UpdateAiProviderCommand, AiProviderConfigDto>
{
    public Task<Result<AiProviderConfigDto>> Handle(UpdateAiProviderCommand command, CancellationToken cancellationToken) =>
        service.UpdateConfigAsync(command.Request, cancellationToken);
}

internal sealed class TestAiProviderHandler(IAiProviderAdminService service)
    : ICommandHandler<TestAiProviderCommand, TestAiProviderResponseDto>
{
    public Task<Result<TestAiProviderResponseDto>> Handle(TestAiProviderCommand command, CancellationToken cancellationToken) =>
        service.TestConnectionAsync(command.Provider, command.EndpointUrl, cancellationToken);
}

internal sealed class AiProviderEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/admin/ai-provider", async (ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetAiProviderQuery(), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAiAdmin");

        app.MapPut("/admin/ai-provider", async (UpdateAiProviderRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new UpdateAiProviderCommand(request), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAiAdmin");

        app.MapPut("/admin/master-data/ai", async (UpdateAiProviderRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new UpdateAiProviderCommand(request), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAiAdmin");

        app.MapPost("/admin/ai-provider/test", async (TestAiProviderRequest? request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new TestAiProviderCommand(request?.Provider, request?.EndpointUrl), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAiAdmin");

        app.MapPost("/admin/master-data/ai/test", async (TestAiProviderRequest? request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new TestAiProviderCommand(request?.Provider, request?.EndpointUrl), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAiAdmin");
    }
}
