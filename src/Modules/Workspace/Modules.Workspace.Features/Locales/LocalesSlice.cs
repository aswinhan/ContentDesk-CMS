namespace Modules.Workspace.Features.Locales;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record GetAdminLocalesQuery : IQuery<IReadOnlyList<SupportedLocaleDto>>;

public sealed record ReplaceAdminLocalesRequest(IReadOnlyList<SupportedLocaleInputDto> Locales);

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record ReplaceAdminLocalesCommand(
    IReadOnlyList<SupportedLocaleInputDto> Locales) : ICommand<IReadOnlyList<SupportedLocaleDto>>;

public sealed record AddLocaleRequest(string Code, string Name, IReadOnlyList<string>? FallbackChain);

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record AddLocaleCommand(
    string Code,
    string Name,
    IReadOnlyList<string> FallbackChain) : ICommand<SupportedLocaleDto>;

public sealed record UpdateLocaleRequest(bool? IsActive, IReadOnlyList<string>? FallbackChain);

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record UpdateLocaleCommand(
    string Code,
    bool? IsActive,
    IReadOnlyList<string>? FallbackChain) : ICommand<SupportedLocaleDto>;

public sealed class ReplaceAdminLocalesValidator : AbstractValidator<ReplaceAdminLocalesCommand>
{
    public ReplaceAdminLocalesValidator()
    {
        RuleFor(command => command.Locales).NotNull();
        RuleFor(command => command.Locales)
            .Must(list => list.Any(item =>
                string.Equals(item.Code, SupportedLocale.MandatoryBaseCode, StringComparison.OrdinalIgnoreCase) &&
                item.IsActive))
            .WithMessage("en-US must remain present and active as the mandatory base locale.");
    }
}

public sealed class AddLocaleValidator : AbstractValidator<AddLocaleCommand>
{
    public AddLocaleValidator()
    {
        RuleFor(command => command.Code).NotEmpty().MaximumLength(20);
        RuleFor(command => command.Name).NotEmpty().MaximumLength(120);
    }
}

internal sealed class GetAdminLocalesHandler(IWorkspaceService service)
    : IQueryHandler<GetAdminLocalesQuery, IReadOnlyList<SupportedLocaleDto>>
{
    public async Task<Result<IReadOnlyList<SupportedLocaleDto>>> Handle(
        GetAdminLocalesQuery query,
        CancellationToken cancellationToken) =>
        Result.Success(await service.GetLocalesAsync(cancellationToken));
}

internal sealed class ReplaceAdminLocalesHandler(IWorkspaceService service)
    : ICommandHandler<ReplaceAdminLocalesCommand, IReadOnlyList<SupportedLocaleDto>>
{
    public Task<Result<IReadOnlyList<SupportedLocaleDto>>> Handle(
        ReplaceAdminLocalesCommand command,
        CancellationToken cancellationToken) =>
        service.ReplaceLocalesAsync(command.Locales, cancellationToken);
}

internal sealed class AddLocaleHandler(IWorkspaceService service)
    : ICommandHandler<AddLocaleCommand, SupportedLocaleDto>
{
    public Task<Result<SupportedLocaleDto>> Handle(
        AddLocaleCommand command,
        CancellationToken cancellationToken) =>
        service.AddLocaleAsync(command.Code, command.Name, command.FallbackChain, cancellationToken);
}

internal sealed class UpdateLocaleHandler(IWorkspaceService service)
    : ICommandHandler<UpdateLocaleCommand, SupportedLocaleDto>
{
    public Task<Result<SupportedLocaleDto>> Handle(
        UpdateLocaleCommand command,
        CancellationToken cancellationToken) =>
        service.UpdateLocaleAsync(command.Code, command.IsActive, command.FallbackChain, cancellationToken);
}

internal sealed class LocalesEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/admin/locales", async (ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetAdminLocalesQuery(), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("WorkspaceAdmin");

        app.MapPut("/admin/locales", async (ReplaceAdminLocalesRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new ReplaceAdminLocalesCommand(request.Locales), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("WorkspaceAdmin");

        app.MapPost("/admin/master-data/locales", async (AddLocaleRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new AddLocaleCommand(request.Code, request.Name, request.FallbackChain ?? []), ct);
            return result.Match(dto => Results.Created($"/api/v1/admin/master-data/locales/{dto.Code}", dto), CustomResults.Problem);
        }).RequireAuthorization().WithTags("WorkspaceAdmin");

        app.MapPatch("/admin/master-data/locales/{code}", async (string code, UpdateLocaleRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new UpdateLocaleCommand(Uri.UnescapeDataString(code), request.IsActive, request.FallbackChain), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("WorkspaceAdmin");
    }
}