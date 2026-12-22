namespace Modules.Workspace.Features.Projects;

internal sealed class ProjectsEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/projects", async (ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetScopedProjectsQuery(), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        app.MapGet("/projects/check-name", async (string? name, ISender sender, CancellationToken ct) =>
            (await sender.Send(new CheckProjectNameQuery(name ?? string.Empty), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        app.MapPost("/projects", async (CreateProjectRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(
                new CreateProjectCommand(request.Name, request.Description ?? string.Empty, request.LocaleCount), ct);
            return result.Match(dto => Results.Created($"/api/v1/projects/{dto.Id}", dto), CustomResults.Problem);
        }).RequireAuthorization().WithTags("Workspace");

        app.MapPost("/projects/{projectId:guid}/duplicate", async (Guid projectId, DuplicateProjectRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(
                new DuplicateProjectCommand(projectId, request.Name ?? string.Empty, request.Description ?? string.Empty, request.IncludeEnvironments), ct);
            return result.Match(dto => Results.Accepted($"/api/v1/projects/{dto.ProjectId}", dto), CustomResults.Problem);
        }).RequireAuthorization().WithTags("Workspace");

        app.MapGet("/dashboard/summary", async (ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetDashboardSummaryQuery(), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");
    }
}