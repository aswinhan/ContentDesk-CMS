namespace Modules.LocalizationAi.Domain.Services;

public sealed record MaskedSegmentResult(
    string MaskedText,
    IReadOnlyDictionary<string, string> RestoreMap)
{
    public string Unmask(string translatedMaskedText)
    {
        if (string.IsNullOrEmpty(translatedMaskedText) || RestoreMap.Count == 0)
        {
            return translatedMaskedText ?? string.Empty;
        }

        var result = translatedMaskedText;
        foreach (var (marker, original) in RestoreMap)
        {
            result = result.Replace(marker, original, StringComparison.Ordinal);
        }

        return result;
    }
}

public static partial class SpanTokenMasker
{
    private const string GreekAndMathChars = "πλΩΔ±≤≥≠≈×÷°∞Σμ²³";
    private static readonly SearchValues<char> ProtectedSymbolValues = SearchValues.Create(GreekAndMathChars);

    [GeneratedRegex(@"</?[a-zA-Z][a-zA-Z0-9]*\b[^>]*?/?>", RegexOptions.CultureInvariant)]
    private static partial Regex HtmlTagRegex();

    [GeneratedRegex(@"\{\{[^}]+\}\}|\{[a-zA-Z0-9_.-]+(?::[^}]+)?\}|%[dfs]", RegexOptions.CultureInvariant)]
    private static partial Regex PlaceholderRegex();

    [GeneratedRegex(@"\[T\d+\]", RegexOptions.CultureInvariant)]
    private static partial Regex ResidualMarkerRegex();

    public static MaskedSegmentResult Mask(
        string sourceText,
        bool isHtml,
        IReadOnlyList<string>? nonTranslatableTerms = null)
    {
        if (string.IsNullOrEmpty(sourceText))
        {
            return new MaskedSegmentResult(string.Empty, new Dictionary<string, string>());
        }

        var spans = new List<(int Start, int Length, int Priority)>();

        if (isHtml)
        {
            foreach (Match match in HtmlTagRegex().Matches(sourceText))
            {
                spans.Add((match.Index, match.Length, 1));
            }
        }

        foreach (Match match in PlaceholderRegex().Matches(sourceText))
        {
            spans.Add((match.Index, match.Length, 2));
        }

        if (nonTranslatableTerms is { Count: > 0 })
        {
            foreach (var term in nonTranslatableTerms.Where(t => !string.IsNullOrWhiteSpace(t)).OrderByDescending(t => t.Length))
            {
                var searchStart = 0;
                while (searchStart < sourceText.Length)
                {
                    var found = sourceText.IndexOf(term, searchStart, StringComparison.Ordinal);
                    if (found < 0)
                    {
                        break;
                    }

                    spans.Add((found, term.Length, 3));
                    searchStart = found + term.Length;
                }
            }
        }

        CollectGreekAndMathRuns(sourceText.AsSpan(), spans);

        if (spans.Count == 0)
        {
            return new MaskedSegmentResult(sourceText, new Dictionary<string, string>());
        }

        var selected = SelectNonOverlappingSpans(spans);
        var restoreMap = new Dictionary<string, string>(selected.Count, StringComparer.Ordinal);
        var builder = new StringBuilder(sourceText.Length + selected.Count * 4);
        var cursor = 0;

        for (var idx = 0; idx < selected.Count; idx++)
        {
            var span = selected[idx];
            if (span.Start > cursor)
            {
                builder.Append(sourceText.AsSpan(cursor, span.Start - cursor));
            }

            var marker = $"[T{idx}]";
            var original = sourceText.Substring(span.Start, span.Length);
            restoreMap[marker] = original;
            builder.Append(marker);
            cursor = span.Start + span.Length;
        }

        if (cursor < sourceText.Length)
        {
            builder.Append(sourceText.AsSpan(cursor));
        }

        return new MaskedSegmentResult(builder.ToString(), restoreMap);
    }

    public static bool HasResidualUnmaskMarkers(string text) =>
        !string.IsNullOrEmpty(text) && ResidualMarkerRegex().IsMatch(text);

    private static void CollectGreekAndMathRuns(
        ReadOnlySpan<char> span,
        List<(int Start, int Length, int Priority)> spans)
    {
        var offset = 0;
        while (offset < span.Length)
        {
            var relIdx = span[offset..].IndexOfAny(ProtectedSymbolValues);
            if (relIdx < 0)
            {
                break;
            }

            var runStart = offset + relIdx;
            var runEnd = runStart + 1;
            while (runEnd < span.Length && ProtectedSymbolValues.Contains(span[runEnd]))
            {
                runEnd++;
            }

            spans.Add((runStart, runEnd - runStart, 4));
            offset = runEnd;
        }
    }

    private static List<(int Start, int Length)> SelectNonOverlappingSpans(
        List<(int Start, int Length, int Priority)> candidates)
    {
        var ordered = candidates
            .OrderBy(c => c.Priority)
            .ThenByDescending(c => c.Length)
            .ThenBy(c => c.Start)
            .ToList();

        var accepted = new List<(int Start, int Length)>(ordered.Count);
        foreach (var candidate in ordered)
        {
            var candidateEnd = candidate.Start + candidate.Length;
            var overlaps = accepted.Any(existing =>
                candidate.Start < existing.Start + existing.Length &&
                candidateEnd > existing.Start);

            if (!overlaps)
            {
                accepted.Add((candidate.Start, candidate.Length));
            }
        }

        accepted.Sort((a, b) => a.Start.CompareTo(b.Start));
        return accepted;
    }
}
