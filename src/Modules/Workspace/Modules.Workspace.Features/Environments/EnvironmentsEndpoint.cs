namespace Modules.Workspace.Features.Environments;

internal sealed class EnvironmentsEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/projects/{projectId:guid}/environments", async (Guid projectId, ISender sender, CancellationToken ct) =>
            (await sender.Send(new GetProjectEnvironmentsQuery(projectId), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        app.MapGet("/projects/{projectId:guid}/environments/check-name", async (Guid projectId, string? name, ISender sender, CancellationToken ct) =>
            (await sender.Send(new CheckEnvironmentNameQuery(projectId, name ?? string.Empty), ct)).Match(Results.Ok, CustomResults.Problem))
            .RequireAuthorization().WithTags("Workspace");

        static async Task<IResult> CreateOrCloneAsync(
            Guid projectId,
            CreateOrCloneEnvironmentRequest request,
            bool defaultCopyContent,
            ISender sender,
            CancellationToken ct)
        {
            var copyContent = request.CopyContent ?? defaultCopyContent;
            var result = await sender.Send(
                new CreateOrCloneEnvironmentCommand(
                    projectId,
                    request.EffectiveName,
                    copyContent,
                    copyContent ? request.EffectiveSourceEnvironmentId : null,
                    request.Notes),
                ct);

            return result.Match(
                dto => Results.Created($"/api/v1/projects/{projectId}/environments/{dto.Environment.Id}", dto),
                CustomResults.Problem);
        }

        app.MapPost("/projects/{projectId:guid}/environments", (Guid projectId, CreateOrCloneEnvironmentRequest req, ISender sender, CancellationToken ct) =>
            CreateOrCloneAsync(projectId, req, defaultCopyContent: false, sender, ct))
            .RequireAuthorization().WithTags("Workspace");

        app.MapPost("/projects/{projectId:guid}/environments/clone", (Guid projectId, CreateOrCloneEnvironmentRequest req, ISender sender, CancellationToken ct) =>
            CreateOrCloneAsync(projectId, req, defaultCopyContent: true, sender, ct))
            .RequireAuthorization().WithTags("Workspace");
    }
}