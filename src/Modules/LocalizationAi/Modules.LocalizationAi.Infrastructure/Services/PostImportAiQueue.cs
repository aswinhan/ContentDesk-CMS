namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed class PostImportAiQueue(
    BatchAiJobChannel jobChannel,
    IContentCatalogAiApi catalogAiApi,
    IAsyncJobTracker jobTracker) : IPostImportAiQueue
{
    public async Task<PostImportAiQueueResult> EnqueueBlankTargetTranslationAsync(
        PostImportAiQueueRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var targetLocales = request.TargetLocales
            .Where(l => !string.IsNullOrWhiteSpace(l) && !string.Equals(l.Trim(), "en-US", StringComparison.OrdinalIgnoreCase))
            .Select(l => l.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (request.NewlyInsertedKeyIds.Count == 0 || targetLocales.Length == 0)
        {
            return new PostImportAiQueueResult(string.Empty, 0);
        }

        var scopeInfo = await catalogAiApi.ResolveScopeInfoAsync(
            request.ProjectId, request.EnvironmentId, request.ContainerId, cancellationToken);

        var jobId = $"job-excel-ai-{Guid.NewGuid():N}";
        var queuedSegments = request.NewlyInsertedKeyIds.Count * targetLocales.Length;

        await jobTracker.CreateJobAsync(
            new AsyncJobCreateRequest(
                jobId,
                "BatchAi",
                $"Excel Import AI Drafts ({targetLocales.Length} locales)",
                $"Queued {queuedSegments} blank target segment(s)...",
                request.RequestedByUserId ?? Guid.Empty,
                request.ProjectId,
                request.EnvironmentId,
                ["lqa-queue", "static-text", "container-workspace"]),
            cancellationToken);

        await jobChannel.WriteAsync(
            new BatchAiJobMessage(
                jobId,
                request.ProjectId,
                scopeInfo?.ProjectName ?? "Project",
                request.EnvironmentId,
                scopeInfo?.EnvironmentName ?? "stage",
                request.ContainerId,
                scopeInfo?.ContainerSlug ?? "container",
                request.NewlyInsertedKeyIds,
                targetLocales,
                "Technical / Standard",
                OverwriteExisting: false,
                request.RequestedByUserId,
                null,
                $"Excel import batch {request.BatchId:D}",
                Guid.NewGuid().ToString("N")),
            cancellationToken);

        return new PostImportAiQueueResult(jobId, queuedSegments);
    }
}

internal sealed class BatchAiTranslationService(
    BatchAiJobChannel jobChannel,
    IContentCatalogAiApi catalogAiApi,
    ICurrentUserContext currentUserContext,
    IAsyncJobTracker jobTracker) : IBatchAiTranslationService
{
    public async Task<Result<BatchAiStartResponseDto>> EnqueueBatchAsync(
        BatchAiRequest request,
        CancellationToken cancellationToken = default)
    {
        var scopeInfo = await catalogAiApi.ResolveScopeInfoAsync(
            request.ProjectId, request.EnvId, request.ContainerId, cancellationToken);
        if (scopeInfo is null)
        {
            return Result.Failure<BatchAiStartResponseDto>(
                Error.NotFound("LocalizationAi.ScopeNotFound", "Project, environment, or container was not found."));
        }

        if (scopeInfo.IsActiveProduction)
        {
            var isAdminOrManager = currentUserContext.IsAdmin ||
                currentUserContext.HasPermission(PermissionKey.EnvHotfixProd);
            if (!isAdminOrManager)
            {
                return Result.Failure<BatchAiStartResponseDto>(
                    Error.Forbidden("LocalizationAi.ProdHotfixForbidden", "Batch AI on Active Production requires Admin or Manager."));
            }

            if (string.IsNullOrWhiteSpace(request.HotfixReason))
            {
                return Result.Failure<BatchAiStartResponseDto>(
                    Error.Validation("LocalizationAi.HotfixReasonRequired", "A mandatory hotfix reason is required for Active Production Batch AI."));
            }
        }

        var targetLocales = request.TargetLocales
            .Where(l => !string.IsNullOrWhiteSpace(l) && !string.Equals(l.Trim(), "en-US", StringComparison.OrdinalIgnoreCase))
            .Select(l => l.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (targetLocales.Length == 0)
        {
            return Result.Failure<BatchAiStartResponseDto>(
                Error.Validation("LocalizationAi.TargetLocalesRequired", "At least one non-en-US target locale is required."));
        }

        var toneLabel = (request.Tone ?? "technical").Trim().ToLowerInvariant() switch
        {
            "less_formal" => "UI Microcopy (Concise)",
            "more_formal" => "Industrial Safety & Compliance",
            _ => "Technical / Standard"
        };

        var jobId = $"job-batch-ai-{Guid.NewGuid():N}";
        await jobTracker.CreateJobAsync(
            new AsyncJobCreateRequest(
                jobId,
                "BatchAi",
                $"Batch AI Translation • {scopeInfo.ContainerSlug}",
                $"Queued translation across {targetLocales.Length} locale(s)...",
                currentUserContext.UserId ?? Guid.Empty,
                scopeInfo.ProjectId,
                scopeInfo.EnvironmentId,
                ["lqa-queue", "static-text", "container-workspace", "dashboard-summary"]),
            cancellationToken);

        await jobChannel.WriteAsync(
            new BatchAiJobMessage(
                jobId,
                scopeInfo.ProjectId,
                scopeInfo.ProjectName,
                scopeInfo.EnvironmentId,
                scopeInfo.EnvironmentName,
                scopeInfo.ContainerId,
                scopeInfo.ContainerSlug,
                request.KeyIds,
                targetLocales,
                toneLabel,
                request.OverwriteExisting,
                currentUserContext.UserId,
                currentUserContext.Email,
                request.HotfixReason?.Trim(),
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N")),
            cancellationToken);

        return Result.Success(new BatchAiStartResponseDto(jobId));
    }
}
