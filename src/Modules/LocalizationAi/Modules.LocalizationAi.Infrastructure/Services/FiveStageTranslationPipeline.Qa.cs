namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class FiveStageTranslationPipeline
{
    private bool HasTokenOrTagCorruption(AiSourceKeyDto key, string unmaskedTarget)
    {
        var flags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(key.EnUsValue, unmaskedTarget, key.IsHtml, key.MaxCharacterLimit));
        return flags.Any(f => f.Code is
            RuleQaCode.MissingProtectedSymbol or
            RuleQaCode.BrokenPlaceholder or
            RuleQaCode.HtmlTagMismatch or
            RuleQaCode.MissingUnmaskMarker);
    }

    private AiTranslationDraftWriteItem EvaluateStage5(
        AiSourceKeyDto key,
        string targetLocale,
        string targetText,
        byte confidence,
        GlossaryMatchSummary glossary)
    {
        var requiredApproved = glossary.ApprovedEquivalents.Select(e => e.ApprovedTarget).ToArray();
        var flags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(
            key.EnUsValue, targetText, key.IsHtml, key.MaxCharacterLimit, glossary.ForbiddenTerms, requiredApproved));

        var hasBlocking = flags.Any(f => f.Severity == RuleQaSeverity.Error);
        var adjustedConfidence = hasBlocking ? Math.Min(confidence, (byte)74) : confidence;

        return new AiTranslationDraftWriteItem(
            key.KeyId, key.ProjectId, key.EnvironmentId, key.ContainerId,
            targetLocale, targetText, adjustedConfidence,
            JsonSerializer.Serialize(flags, JsonOptions), flags.Count > 0);
    }
}
