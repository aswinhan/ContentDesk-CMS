namespace Modules.LocalizationAi.Infrastructure.Services;

public sealed partial class DeterministicRuleQaService : IDeterministicRuleQaService
{
    private const string ProtectedSymbolCharacters = "πλΩΔ±≤≥≠≈×÷°∞Σμ²³";

    private static readonly SearchValues<char> ProtectedSymbolSearchValues =
        SearchValues.Create(ProtectedSymbolCharacters);

    [GeneratedRegex(@"\{\{[^}]+\}\}|\{[a-zA-Z0-9_.-]+(?::[^}]+)?\}|%[dfs]", RegexOptions.CultureInvariant)]
    private static partial Regex PlaceholderRegex();

    [GeneratedRegex(@"\b\d+(?:[.,]\d+)?(?:-[A-Za-z0-9]+)*(?:°C|°F|°|V|A|W|kW|Hz|RPM|Ω|%)?", RegexOptions.CultureInvariant)]
    private static partial Regex NumericUnitRegex();

    public ProtectedTokenExtractionResult ExtractProtectedTokens(string sourceText, bool isHtml = false)
    {
        var text = sourceText ?? string.Empty;
        var symbolCounts = CountProtectedSymbols(text.AsSpan());
        var placeholders = ExtractPlaceholders(text);
        var numericTokens = ExtractNumericTokens(text);
        IReadOnlyList<string> htmlTags = isHtml ? ExtractHtmlTagSummaries(text) : [];

        var uniqueTokens = new List<string>();
        var seen = new HashSet<string>(StringComparer.Ordinal);

        foreach (var ch in ProtectedSymbolCharacters)
        {
            if (symbolCounts.ContainsKey(ch) && seen.Add(ch.ToString()))
            {
                uniqueTokens.Add(ch.ToString());
            }
        }

        foreach (var placeholder in placeholders)
        {
            if (seen.Add(placeholder))
            {
                uniqueTokens.Add(placeholder);
            }
        }

        foreach (var numericToken in numericTokens)
        {
            if (seen.Add(numericToken))
            {
                uniqueTokens.Add(numericToken);
            }
        }

        return new ProtectedTokenExtractionResult(uniqueTokens, symbolCounts, placeholders, numericTokens, htmlTags);
    }

    public IReadOnlyList<RuleQaFlag> Evaluate(RuleQaEvaluationRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        var targetText = request.TargetText ?? string.Empty;
        if (string.IsNullOrWhiteSpace(targetText))
        {
            return [];
        }

        var sourceText = request.SourceText ?? string.Empty;
        var flags = new List<RuleQaFlag>();

        EvaluateProtectedSymbols(sourceText, targetText, flags);
        EvaluatePlaceholders(sourceText, targetText, flags);
        EvaluateResidualUnmaskMarkers(targetText, flags);

        if (request.IsHtml)
        {
            EvaluateHtmlParity(sourceText, targetText, flags);
        }

        EvaluateGlossary(request, targetText, flags);
        EvaluateNumericTokens(sourceText, targetText, flags);
        EvaluateMaxLength(request, targetText, flags);

        return flags;
    }

    private static void EvaluateResidualUnmaskMarkers(string targetText, List<RuleQaFlag> flags)
    {
        if (SpanTokenMasker.HasResidualUnmaskMarkers(targetText))
        {
            flags.Add(new RuleQaFlag(
                RuleQaCode.MissingUnmaskMarker,
                RuleQaSeverity.Error,
                "[Tn]",
                "Residual [Tn] masking marker found in translated text."));
        }
    }

    private static void EvaluateProtectedSymbols(string sourceText, string targetText, List<RuleQaFlag> flags)
    {
        var sourceSymbols = CountProtectedSymbols(sourceText.AsSpan());
        var targetSymbols = CountProtectedSymbols(targetText.AsSpan());

        foreach (var (symbol, expectedCount) in sourceSymbols)
        {
            var actualCount = targetSymbols.GetValueOrDefault(symbol, 0);
            if (actualCount < expectedCount)
            {
                flags.Add(new RuleQaFlag(
                    RuleQaCode.MissingProtectedSymbol,
                    RuleQaSeverity.Error,
                    symbol.ToString(),
                    $"Protected symbol '{symbol}' count mismatch (expected {expectedCount}, found {actualCount})."));
            }
        }
    }

    private static void EvaluatePlaceholders(string sourceText, string targetText, List<RuleQaFlag> flags)
    {
        var sourcePlaceholders = ExtractPlaceholderMultiset(sourceText);
        var targetPlaceholders = ExtractPlaceholderMultiset(targetText);

        foreach (var (placeholder, expectedCount) in sourcePlaceholders)
        {
            var actualCount = targetPlaceholders.GetValueOrDefault(placeholder, 0);
            if (actualCount < expectedCount)
            {
                flags.Add(new RuleQaFlag(
                    RuleQaCode.BrokenPlaceholder,
                    RuleQaSeverity.Error,
                    placeholder,
                    $"Required placeholder '{placeholder}' from en-US source is missing or altered."));
            }
        }

        foreach (var (placeholder, actualCount) in targetPlaceholders)
        {
            var expectedCount = sourcePlaceholders.GetValueOrDefault(placeholder, 0);
            if (actualCount > expectedCount)
            {
                flags.Add(new RuleQaFlag(
                    RuleQaCode.BrokenPlaceholder,
                    RuleQaSeverity.Error,
                    placeholder,
                    $"Unexpected placeholder '{placeholder}' not matching en-US source."));
            }
        }
    }
}
