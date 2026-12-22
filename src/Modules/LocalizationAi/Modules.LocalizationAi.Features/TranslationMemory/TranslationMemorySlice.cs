namespace Modules.LocalizationAi.Features.TranslationMemory;

[RequirePermission(PermissionKey.ProjectRead)]
public sealed record GetTranslationMemoryQuery(
    string? ProjectId,
    string? Search,
    string? TargetLocale) : IQuery<TmListResponseDto>;

internal sealed class GetTranslationMemoryHandler(IGlossaryAndTmService service)
    : IQueryHandler<GetTranslationMemoryQuery, TmListResponseDto>
{
    public Task<Result<TmListResponseDto>> Handle(GetTranslationMemoryQuery query, CancellationToken cancellationToken) =>
        service.GetTranslationMemoryAsync(query.ProjectId, query.Search, query.TargetLocale, cancellationToken);
}

internal sealed class TranslationMemoryEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/translation-memory", async (string? projectId, string? search, string? targetLocale, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetTranslationMemoryQuery(projectId, search, targetLocale), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");

        app.MapGet("/language-hub/tm", async (string? projectId, string? search, string? targetLocale, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetTranslationMemoryQuery(projectId, search, targetLocale), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("LocalizationAi");
    }
}
