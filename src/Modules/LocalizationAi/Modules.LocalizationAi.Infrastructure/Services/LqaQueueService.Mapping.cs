namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class LqaQueueService
{
    private async Task<(LqaQueueItemDto Dto, bool HasBlockingError)> MapToQueueItemAsync(
        LqaSegmentRecordDto seg,
        string projectSlot,
        CancellationToken cancellationToken)
    {
        var flags = await EvaluateWithGlossaryAsync(
            seg.ProjectId, seg.LocaleCode, seg.SourceText, seg.TargetText, seg.IsHtml, seg.MaxCharacterLimit, cancellationToken);
        var blockingFlags = flags.Where(f => f.Severity == RuleQaSeverity.Error).ToArray();
        var hasBlocking = blockingFlags.Length > 0;

        var category = hasBlocking ? "qa_error" : seg.IsOutdated ? "outdated" : "ai_draft";
        var critique = hasBlocking ? string.Join(" ", blockingFlags.Select(f => f.Message)) : null;

        var dto = new LqaQueueItemDto(
            seg.StaticTextValueId.ToString("D"),
            seg.ProjectId.ToString("D"),
            seg.ProjectName,
            projectSlot,
            seg.EnvironmentId.ToString("D"),
            seg.EnvironmentName,
            seg.ContainerId.ToString("D"),
            seg.ContainerSlug,
            seg.KeyIdentifier,
            seg.LocaleCode,
            category,
            seg.ConfidenceScore,
            seg.SourceText,
            seg.PreviousSourceText,
            seg.TargetText,
            seg.MaxCharacterLimit ?? 80,
            critique,
            null,
            seg.UpdatedAtUtc.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture));

        return (dto, hasBlocking);
    }

    private async Task<IReadOnlyList<RuleQaFlag>> EvaluateWithGlossaryAsync(
        Guid projectId,
        string targetLocale,
        string sourceText,
        string targetText,
        bool isHtml,
        int? maxCharacterLimit,
        CancellationToken cancellationToken)
    {
        var matcher = await glossaryCache.GetMatcherAsync(projectId, targetLocale, cancellationToken);
        var glossary = matcher.Match(sourceText);
        var requiredApproved = glossary.ApprovedEquivalents.Select(e => e.ApprovedTarget).ToArray();

        return ruleQaService.Evaluate(new RuleQaEvaluationRequest(
            sourceText, targetText, isHtml, maxCharacterLimit, glossary.ForbiddenTerms, requiredApproved));
    }

    private async Task PromoteToTranslationMemoryAsync(
        LqaApprovalTargetInfoDto approved,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(approved.TargetText))
        {
            return;
        }

        var sourceHash = TranslationTextNormalizer.ComputeSourceHash(approved.SourceText);
        var existing = await dbContext.TranslationMemoryEntries
            .FirstOrDefaultAsync(tm =>
                tm.SourceLocale == "en-US" &&
                tm.TargetLocale == approved.LocaleCode &&
                tm.ProjectId == approved.ProjectId &&
                tm.SourceTextHash == sourceHash,
                cancellationToken);

        var approverName = currentUserContext.Email ?? "Reviewer";
        if (existing is not null)
        {
            existing.RecordApprovalOrReuse(approved.TargetText, currentUserContext.UserId, approverName, utcNow);
        }
        else
        {
            dbContext.TranslationMemoryEntries.Add(TranslationMemoryEntry.Create(
                Guid.NewGuid(),
                GlossaryScopeType.ProjectOverride,
                approved.ProjectId,
                "en-US",
                approved.LocaleCode,
                sourceHash,
                approved.SourceText,
                approved.TargetText,
                currentUserContext.UserId,
                approverName,
                utcNow));
        }
    }
}
