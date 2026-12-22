namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class LqaQueueService
{
    public async Task<Result<RejectLqaItemResponseDto>> RejectAsync(
        Guid itemId,
        string reason,
        CancellationToken cancellationToken = default)
    {
        var current = await catalogAiApi.GetLqaSegmentByValueIdAsync(itemId, cancellationToken);
        if (current is null)
        {
            return Result.Failure<RejectLqaItemResponseDto>(Error.NotFound("Lqa.ItemNotFound", "LQA queue segment was not found."));
        }

        if (!currentUserContext.HasScopeAccess(current.ProjectId, current.EnvironmentId))
        {
            return Result.Failure<RejectLqaItemResponseDto>(Error.Forbidden("Auth.ScopeForbidden", "Segment is outside your RBAC scope."));
        }

        var rejected = await catalogAiApi.RejectLqaSegmentAsync(
            itemId, reason, currentUserContext.UserId, cancellationToken);

        if (rejected is null)
        {
            return Result.Failure<RejectLqaItemResponseDto>(Error.NotFound("Lqa.ItemNotFound", "LQA queue segment was not found."));
        }

        if (currentUserContext.UserId.HasValue)
        {
            dbContext.LqaReviewDecisions.Add(LqaReviewDecision.Create(
                Guid.NewGuid(), rejected.ProjectId, rejected.EnvironmentId, rejected.StaticTextValueId,
                currentUserContext.UserId.Value, LqaDecisionType.Rejected, rejected.ConfidenceScore,
                rejected.RuleQaFlagsJson, reason.Trim(), timeProvider.GetUtcNow()));
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var audit = await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "reviewer@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, rejected.ProjectId, current.ProjectName,
                rejected.EnvironmentId, current.EnvironmentName, rejected.ContainerId,
                "LQA_SEGMENT_REJECTED", $"{rejected.KeyIdentifier} [{rejected.LocaleCode}]",
                rejected.TargetText, $"Rejected: {reason.Trim()}",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), reason.Trim()),
            cancellationToken);

        return Result.Success(new RejectLqaItemResponseDto(itemId.ToString("D"), audit.CurrentHash));
    }

    public async Task<Result<ApprovePassingLqaResponseDto>> ApproveAllPassingAsync(
        CancellationToken cancellationToken = default)
    {
        var scopedSegments = await catalogAiApi.GetScopedLqaPendingSegmentsAsync(
            currentUserContext.AccessibleProjectIds,
            currentUserContext.AccessibleEnvironmentIds,
            currentUserContext.IsAdmin,
            cancellationToken);

        var approvedIds = new List<string>();
        var utcNow = timeProvider.GetUtcNow();

        foreach (var seg in scopedSegments)
        {
            var flags = await EvaluateWithGlossaryAsync(
                seg.ProjectId, seg.LocaleCode, seg.SourceText, seg.TargetText, seg.IsHtml, seg.MaxCharacterLimit, cancellationToken);

            if (flags.Any(f => f.Severity == RuleQaSeverity.Error))
            {
                continue;
            }

            var flagsJson = JsonSerializer.Serialize(flags, JsonOptions);
            var approved = await catalogAiApi.ApproveLqaSegmentAsync(
                seg.StaticTextValueId, null, flagsJson, currentUserContext.UserId, cancellationToken);

            if (approved is null)
            {
                continue;
            }

            approvedIds.Add(seg.StaticTextValueId.ToString("D"));

            if (currentUserContext.UserId.HasValue)
            {
                dbContext.LqaReviewDecisions.Add(LqaReviewDecision.Create(
                    Guid.NewGuid(), approved.ProjectId, approved.EnvironmentId, approved.StaticTextValueId,
                    currentUserContext.UserId.Value, LqaDecisionType.Approved, approved.ConfidenceScore,
                    flagsJson, "Bulk approved passing segment", utcNow));
            }

            await PromoteToTranslationMemoryAsync(approved, utcNow, cancellationToken);
        }

        if (approvedIds.Count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return Result.Success(new ApprovePassingLqaResponseDto(approvedIds, approvedIds.Count));
    }
}
