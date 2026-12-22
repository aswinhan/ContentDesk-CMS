namespace Modules.LocalizationAi.Features.BatchAi;

[RequirePermission(PermissionKey.AiTranslateBatch)]
public sealed record EnqueueBatchAiCommand(BatchAiRequest Request)
    : ICommand<BatchAiStartResponseDto>, IScopedRequest
{
    public Guid? ProjectId => Request.ProjectId;
    public Guid? EnvironmentId => Request.EnvId;
}

public sealed class EnqueueBatchAiValidator : AbstractValidator<EnqueueBatchAiCommand>
{
    public EnqueueBatchAiValidator()
    {
        RuleFor(command => command.Request).NotNull();
        When(command => command.Request is not null, () =>
        {
            RuleFor(command => command.Request.ProjectId).NotEmpty();
            RuleFor(command => command.Request.EnvId).NotEmpty();
            RuleFor(command => command.Request.ContainerId).NotEmpty();
            RuleFor(command => command.Request.Tone).MaximumLength(100);
            RuleFor(command => command.Request.HotfixReason).MaximumLength(1000);
            RuleFor(command => command.Request.TargetLocales)
                .NotEmpty().WithMessage("Select at least one target locale.")
                .Must(locales => locales.All(loc => !string.Equals(loc?.Trim(), "en-US", StringComparison.OrdinalIgnoreCase)))
                .WithMessage("Mandatory base locale en-US cannot be targeted by Batch AI.");
            RuleForEach(command => command.Request.TargetLocales)
                .NotEmpty()
                .MaximumLength(16);
        });
    }
}

internal sealed class EnqueueBatchAiHandler(IBatchAiTranslationService service)
    : ICommandHandler<EnqueueBatchAiCommand, BatchAiStartResponseDto>
{
    public Task<Result<BatchAiStartResponseDto>> Handle(EnqueueBatchAiCommand command, CancellationToken cancellationToken) =>
        service.EnqueueBatchAsync(command.Request, cancellationToken);
}

internal sealed class BatchAiEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("/ai/translate/batch", async (BatchAiRequest request, ISender sender, CancellationToken ct) =>
        {
            var result = await sender.Send(new EnqueueBatchAiCommand(request), ct);
            return result.Match(dto => Results.Accepted($"/api/v1/jobs/{dto.JobId}", dto), CustomResults.Problem);
        }).RequireAuthorization().RequireRateLimiting(RateLimitPolicyNames.HeavyOpsPolicy).WithTags("LocalizationAi");

        app.MapPost("/projects/{projectId:guid}/envs/{envId:guid}/containers/{containerId:guid}/static-text/batch-ai", async (
            Guid projectId, Guid envId, Guid containerId, ContainerBatchAiRequest request, ISender sender, CancellationToken ct) =>
        {
            var fullRequest = new BatchAiRequest(
                projectId, envId, containerId, request.KeyIds, request.TargetLocales,
                request.Tone, request.OverwriteExisting, request.HotfixReason);
            var result = await sender.Send(new EnqueueBatchAiCommand(fullRequest), ct);
            return result.Match(dto => Results.Accepted($"/api/v1/jobs/{dto.JobId}", dto), CustomResults.Problem);
        }).RequireAuthorization().RequireRateLimiting(RateLimitPolicyNames.HeavyOpsPolicy).WithTags("LocalizationAi");
    }
}
