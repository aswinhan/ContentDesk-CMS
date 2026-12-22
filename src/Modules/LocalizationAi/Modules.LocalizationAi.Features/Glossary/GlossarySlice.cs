namespace Modules.LocalizationAi.Features.Glossary;

[RequirePermission(PermissionKey.ProjectRead)]
public sealed record GetGlossaryQuery(
    string? ProjectId,
    string? Filter,
    string? Search) : IQuery<GlossaryListResponseDto>;

[RequirePermission(PermissionKey.GlossaryManage)]
public sealed record CreateGlossaryTermCommand(
    CreateGlossaryTermRequest Request) : ICommand<GlossaryEntryDto>, IScopedRequest
{
    public Guid? ProjectId =>
        !string.IsNullOrWhiteSpace(Request.Scope) &&
        !string.Equals(Request.Scope, "global", StringComparison.OrdinalIgnoreCase) &&
        Guid.TryParse(Request.Scope, out var parsed)
            ? parsed
            : null;

    public Guid? EnvironmentId => null;
}

[RequirePermission(PermissionKey.GlossaryManage)]
public sealed record UpdateGlossaryTermCommand(
    Guid TermId,
    UpdateGlossaryTermRequest Request) : ICommand<GlossaryEntryDto>;

public sealed class CreateGlossaryTermValidator : AbstractValidator<CreateGlossaryTermCommand>
{
    public CreateGlossaryTermValidator()
    {
        RuleFor(command => command.Request).NotNull();
        When(command => command.Request is not null, () =>
        {
            RuleFor(command => command.Request.Term).NotEmpty().MinimumLength(1).MaximumLength(200);
            RuleFor(command => command.Request.RuleType).NotEmpty().MaximumLength(50);
            RuleFor(command => command.Request.Scope).NotEmpty().MaximumLength(64);
            RuleFor(command => command.Request.PreferredTranslation).MaximumLength(200);
            RuleFor(command => command.Request.Domain).MaximumLength(80);
        });
    }
}

public sealed class UpdateGlossaryTermValidator : AbstractValidator<UpdateGlossaryTermCommand>
{
    public UpdateGlossaryTermValidator()
    {
        RuleFor(command => command.TermId).NotEmpty();
        RuleFor(command => command.Request).NotNull();
        When(command => command.Request is not null, () =>
        {
            RuleFor(command => command.Request.PreferredTranslation).MaximumLength(200);
            RuleFor(command => command.Request.Domain).MaximumLength(80);
        });
    }
}

internal sealed class GetGlossaryHandler(IGlossaryAndTmService service)
    : IQueryHandler<GetGlossaryQuery, GlossaryListResponseDto>
{
    public Task<Result<GlossaryListResponseDto>> Handle(GetGlossaryQuery query, CancellationToken cancellationToken) =>
        service.GetGlossaryAsync(query.ProjectId, query.Filter, query.Search, cancellationToken);
}

internal sealed class CreateGlossaryTermHandler(IGlossaryAndTmService service)
    : ICommandHandler<CreateGlossaryTermCommand, GlossaryEntryDto>
{
    public Task<Result<GlossaryEntryDto>> Handle(CreateGlossaryTermCommand command, CancellationToken cancellationToken) =>
        service.CreateGlossaryTermAsync(command.Request, cancellationToken);
}

internal sealed class UpdateGlossaryTermHandler(IGlossaryAndTmService service)
    : ICommandHandler<UpdateGlossaryTermCommand, GlossaryEntryDto>
{
    public Task<Result<GlossaryEntryDto>> Handle(UpdateGlossaryTermCommand command, CancellationToken cancellationToken) =>
        service.UpdateGlossaryTermAsync(command.TermId, command.Request, cancellationToken);
}

internal sealed class GlossaryEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/glossary", async (string? projectId, string? filter, string? search, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetGlossaryQuery(projectId, filter, search), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");

        app.MapGet("/language-hub/glossary", async (string? projectId, string? filter, string? search, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetGlossaryQuery(projectId, filter, search), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");

        app.MapPost("/glossary", async (CreateGlossaryTermRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new CreateGlossaryTermCommand(request), ct);
            return result.Match(dto => Results.Created($"/api/v1/glossary/{dto.Id}", dto), CustomResults.Problem);
        }).RequireAuthorization().WithTags("LocalizationAi");

        app.MapPost("/language-hub/glossary", async (CreateGlossaryTermRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new CreateGlossaryTermCommand(request), ct);
            return result.Match(dto => Results.Created($"/api/v1/language-hub/glossary/{dto.Id}", dto), CustomResults.Problem);
        }).RequireAuthorization().WithTags("LocalizationAi");

        app.MapPatch("/glossary/{termId:guid}", async (Guid termId, UpdateGlossaryTermRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new UpdateGlossaryTermCommand(termId, request), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");

        app.MapPut("/language-hub/glossary/{termId:guid}", async (Guid termId, UpdateGlossaryTermRequest request, ISender sender, CancellationToken ct) =>
            (await sender.Send(new UpdateGlossaryTermCommand(termId, request), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");
    }
}
