namespace Modules.Workspace.Features.Containers;

internal sealed class ContainersEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers", async (
            Guid projectId, Guid environmentId, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetEnvironmentContainersQuery(projectId, environmentId), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        app.MapGet("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/check-name", async (
            Guid projectId, Guid environmentId, string? name, ISender sender, CancellationToken ct) =>
            (await sender.Send(new CheckContainerNameQuery(projectId, environmentId, name ?? string.Empty), ct))
                .Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        app.MapPost("/projects/{projectId:guid}/envs/{environmentId:guid}/containers", async (
            Guid projectId, Guid environmentId, CreateContainerRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(
                new CreateContainerCommand(projectId, environmentId, request.Name, request.Description ?? string.Empty), ct);
            return result.Match(
                dto => Results.Created($"/api/v1/projects/{projectId}/envs/{environmentId}/containers/{dto.Id}", dto),
                CustomResults.Problem);
        }).RequireAuthorization().WithTags("Workspace");

        app.MapPost("/projects/{projectId:guid}/envs/{environmentId:guid}/containers/{containerId:guid}/duplicate", async (
            Guid projectId, Guid environmentId, Guid containerId, DuplicateContainerRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(
                new DuplicateContainerCommand(projectId, environmentId, containerId, request.Name ?? string.Empty, request.Description ?? string.Empty), ct);
            return result.Match(
                dto => Results.Accepted($"/api/v1/projects/{projectId}/envs/{environmentId}/containers/{dto.Container.Id}", dto),
                CustomResults.Problem);
        }).RequireAuthorization().WithTags("Workspace");
    }
}