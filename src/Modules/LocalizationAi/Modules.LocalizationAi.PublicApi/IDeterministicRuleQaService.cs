namespace Modules.LocalizationAi.PublicApi;

public enum RuleQaCode
{
    MissingProtectedSymbol = 0,
    BrokenPlaceholder = 1,
    HtmlTagMismatch = 2,
    MaxLengthExceeded = 3,
    NumericValueChanged = 4,
    ForbiddenGlossaryTerm = 5,
    ApprovedGlossaryMissing = 6,
    MissingUnmaskMarker = 7
}

public enum RuleQaSeverity
{
    Warning = 0,
    Error = 1
}

public sealed record RuleQaFlag(
    RuleQaCode Code,
    RuleQaSeverity Severity,
    string? Token,
    string Message);

public sealed record ProtectedTokenExtractionResult(
    IReadOnlyList<string> Tokens,
    IReadOnlyDictionary<char, int> SymbolCounts,
    IReadOnlyList<string> Placeholders,
    IReadOnlyList<string> NumericTokens,
    IReadOnlyList<string> HtmlTags);

public sealed record RuleQaEvaluationRequest(
    string SourceText,
    string TargetText,
    bool IsHtml = false,
    int? MaxCharacterLimit = null,
    IReadOnlyList<string>? ForbiddenTerms = null,
    IReadOnlyList<string>? RequiredApprovedTerms = null);

public interface IDeterministicRuleQaService
{
    ProtectedTokenExtractionResult ExtractProtectedTokens(string sourceText, bool isHtml = false);

    IReadOnlyList<RuleQaFlag> Evaluate(RuleQaEvaluationRequest request);
}
