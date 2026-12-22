namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class LqaQueueService
{
    public async Task<Result<SaveLqaEditResponseDto>> SaveEditAsync(
        Guid itemId,
        string targetText,
        CancellationToken cancellationToken = default)
    {
        var current = await catalogAiApi.GetLqaSegmentByValueIdAsync(itemId, cancellationToken);
        if (current is null)
        {
            return Result.Failure<SaveLqaEditResponseDto>(Error.NotFound("Lqa.ItemNotFound", "LQA queue segment was not found."));
        }

        if (!currentUserContext.HasScopeAccess(current.ProjectId, current.EnvironmentId))
        {
            return Result.Failure<SaveLqaEditResponseDto>(Error.Forbidden("Auth.ScopeForbidden", "Segment is outside your RBAC scope."));
        }

        var flags = await EvaluateWithGlossaryAsync(
            current.ProjectId, current.LocaleCode, current.SourceText, targetText, current.IsHtml, current.MaxCharacterLimit, cancellationToken);
        var flagsJson = JsonSerializer.Serialize(flags, JsonOptions);

        var updated = await catalogAiApi.UpdateLqaSegmentTextAsync(
            itemId, targetText, flagsJson, currentUserContext.UserId, cancellationToken);

        if (updated is null)
        {
            return Result.Failure<SaveLqaEditResponseDto>(Error.NotFound("Lqa.ItemNotFound", "LQA queue segment was not found."));
        }

        if (currentUserContext.UserId.HasValue)
        {
            dbContext.LqaReviewDecisions.Add(LqaReviewDecision.Create(
                Guid.NewGuid(), updated.ProjectId, updated.EnvironmentId, updated.StaticTextValueId,
                currentUserContext.UserId.Value, LqaDecisionType.Edited, updated.ConfidenceScore,
                flagsJson, "Inline LQA edit", timeProvider.GetUtcNow()));
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var (dto, _) = await MapToQueueItemAsync(updated, "sky", cancellationToken);
        return Result.Success(new SaveLqaEditResponseDto(dto));
    }

    public async Task<Result<ApproveLqaItemResponseDto>> ApproveAsync(
        Guid itemId,
        string? targetText,
        CancellationToken cancellationToken = default)
    {
        var current = await catalogAiApi.GetLqaSegmentByValueIdAsync(itemId, cancellationToken);
        if (current is null)
        {
            return Result.Failure<ApproveLqaItemResponseDto>(Error.NotFound("Lqa.ItemNotFound", "LQA queue segment was not found."));
        }

        if (!currentUserContext.HasScopeAccess(current.ProjectId, current.EnvironmentId))
        {
            return Result.Failure<ApproveLqaItemResponseDto>(Error.Forbidden("Auth.ScopeForbidden", "Segment is outside your RBAC scope."));
        }

        var candidateText = targetText ?? current.TargetText;
        var flags = await EvaluateWithGlossaryAsync(
            current.ProjectId, current.LocaleCode, current.SourceText, candidateText, current.IsHtml, current.MaxCharacterLimit, cancellationToken);

        var blocking = flags.FirstOrDefault(f => f.Severity == RuleQaSeverity.Error);
        if (blocking is not null)
        {
            return Result.Failure<ApproveLqaItemResponseDto>(
                Error.Conflict("Lqa.BlockingRuleQaError", blocking.Message));
        }

        var flagsJson = JsonSerializer.Serialize(flags, JsonOptions);
        var approved = await catalogAiApi.ApproveLqaSegmentAsync(
            itemId, targetText, flagsJson, currentUserContext.UserId, cancellationToken);

        if (approved is null)
        {
            return Result.Failure<ApproveLqaItemResponseDto>(Error.NotFound("Lqa.ItemNotFound", "LQA queue segment was not found."));
        }

        var utcNow = timeProvider.GetUtcNow();
        if (currentUserContext.UserId.HasValue)
        {
            dbContext.LqaReviewDecisions.Add(LqaReviewDecision.Create(
                Guid.NewGuid(), approved.ProjectId, approved.EnvironmentId, approved.StaticTextValueId,
                currentUserContext.UserId.Value, LqaDecisionType.Approved, approved.ConfidenceScore,
                flagsJson, "Approved in LQA queue", utcNow));
        }

        await PromoteToTranslationMemoryAsync(approved, utcNow, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "reviewer@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, approved.ProjectId, current.ProjectName,
                approved.EnvironmentId, current.EnvironmentName, approved.ContainerId,
                "LQA_SEGMENT_APPROVED", $"{approved.KeyIdentifier} [{approved.LocaleCode}]",
                approved.PreviousStatus, "Approved",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(new ApproveLqaItemResponseDto(itemId.ToString("D"), audit.CurrentHash));
    }
}
