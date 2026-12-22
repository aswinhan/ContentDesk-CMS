namespace Modules.LocalizationAi.Infrastructure.Services;

public sealed partial class DeterministicRuleQaService
{
    private static Dictionary<char, int> CountProtectedSymbols(ReadOnlySpan<char> span)
    {
        var counts = new Dictionary<char, int>();
        var remaining = span;

        while (!remaining.IsEmpty)
        {
            var idx = remaining.IndexOfAny(ProtectedSymbolSearchValues);
            if (idx < 0)
            {
                break;
            }

            var matchedChar = remaining[idx];
            counts[matchedChar] = counts.GetValueOrDefault(matchedChar, 0) + 1;
            remaining = remaining[(idx + 1)..];
        }

        return counts;
    }

    private static List<string> ExtractPlaceholders(string text)
    {
        var matches = PlaceholderRegex().Matches(text);
        if (matches.Count == 0)
        {
            return [];
        }

        var result = new List<string>(matches.Count);
        foreach (Match match in matches)
        {
            result.Add(match.Value);
        }

        return result;
    }

    private static Dictionary<string, int> ExtractPlaceholderMultiset(string text)
    {
        var counts = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (Match match in PlaceholderRegex().Matches(text))
        {
            counts[match.Value] = counts.GetValueOrDefault(match.Value, 0) + 1;
        }

        return counts;
    }

    private static List<string> ExtractNumericTokens(string text)
    {
        var scrubbed = PlaceholderRegex().Replace(text, " ");
        var matches = NumericUnitRegex().Matches(scrubbed);
        if (matches.Count == 0)
        {
            return [];
        }

        var result = new List<string>(matches.Count);
        foreach (Match match in matches)
        {
            result.Add(match.Value);
        }

        return result;
    }

    private static Dictionary<string, int> ExtractNumericMultiset(string text)
    {
        var scrubbed = PlaceholderRegex().Replace(text, " ");
        var counts = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (Match match in NumericUnitRegex().Matches(scrubbed))
        {
            counts[match.Value] = counts.GetValueOrDefault(match.Value, 0) + 1;
        }

        return counts;
    }

    private static void EvaluateGlossary(RuleQaEvaluationRequest request, string targetText, List<RuleQaFlag> flags)
    {
        if (request.ForbiddenTerms is { Count: > 0 })
        {
            foreach (var term in request.ForbiddenTerms)
            {
                if (!string.IsNullOrWhiteSpace(term) &&
                    targetText.Contains(term, StringComparison.OrdinalIgnoreCase))
                {
                    flags.Add(new RuleQaFlag(
                        RuleQaCode.ForbiddenGlossaryTerm,
                        RuleQaSeverity.Error,
                        term,
                        $"Forbidden glossary term '{term}' detected."));
                }
            }
        }

        if (request.RequiredApprovedTerms is { Count: > 0 })
        {
            foreach (var term in request.RequiredApprovedTerms)
            {
                if (!string.IsNullOrWhiteSpace(term) &&
                    !targetText.Contains(term, StringComparison.OrdinalIgnoreCase))
                {
                    flags.Add(new RuleQaFlag(
                        RuleQaCode.ApprovedGlossaryMissing,
                        RuleQaSeverity.Error,
                        term,
                        $"Approved glossary equivalent '{term}' is missing."));
                }
            }
        }
    }

    private static void EvaluateNumericTokens(string sourceText, string targetText, List<RuleQaFlag> flags)
    {
        var sourceNumbers = ExtractNumericMultiset(sourceText);
        var targetNumbers = ExtractNumericMultiset(targetText);

        foreach (var (numericToken, expectedCount) in sourceNumbers)
        {
            if (targetNumbers.GetValueOrDefault(numericToken, 0) != expectedCount)
            {
                flags.Add(new RuleQaFlag(
                    RuleQaCode.NumericValueChanged,
                    RuleQaSeverity.Warning,
                    numericToken,
                    $"Numeric/unit token '{numericToken}' differs from en-US source."));
            }
        }

        foreach (var (numericToken, actualCount) in targetNumbers)
        {
            if (!sourceNumbers.ContainsKey(numericToken) && actualCount > 0)
            {
                flags.Add(new RuleQaFlag(
                    RuleQaCode.NumericValueChanged,
                    RuleQaSeverity.Warning,
                    numericToken,
                    $"Unexpected numeric/unit token '{numericToken}' not found in en-US source."));
            }
        }
    }
}
