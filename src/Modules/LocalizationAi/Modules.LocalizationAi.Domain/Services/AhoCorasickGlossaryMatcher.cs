using Modules.LocalizationAi.Domain.Entities;

namespace Modules.LocalizationAi.Domain.Services;

public sealed record GlossaryRuleSpec(
    Guid TermId,
    string TermText,
    GlossaryRuleType RuleType,
    bool IsProjectOverride,
    string? ApprovedTranslation,
    string? ForbiddenReplacement);

public sealed record GlossaryMatchHit(int StartIndex, int Length, GlossaryRuleSpec Rule);

public sealed record GlossaryMatchSummary(
    IReadOnlyList<GlossaryMatchHit> Hits,
    IReadOnlyList<string> NonTranslatableSpans,
    IReadOnlyList<(string SourceTerm, string ApprovedTarget)> ApprovedEquivalents,
    IReadOnlyList<string> ForbiddenTerms);

public sealed partial class AhoCorasickGlossaryMatcher
{
    private const string GreekAndMathSymbols = "πλΩΔ±≤≥≠≈×÷°∞Σμ²³";
    private static readonly SearchValues<char> SymbolSet = SearchValues.Create(GreekAndMathSymbols);

    private sealed class TrieNode
    {
        public Dictionary<char, TrieNode> Children { get; } = [];
        public TrieNode? Fail { get; set; }
        public List<GlossaryRuleSpec>? Outputs { get; set; }
    }

    private readonly TrieNode _root = new();

    public AhoCorasickGlossaryMatcher(IEnumerable<GlossaryRuleSpec> rules)
    {
        ArgumentNullException.ThrowIfNull(rules);
        var merged = new Dictionary<(string Term, GlossaryRuleType RuleType), GlossaryRuleSpec>();
        foreach (var rule in rules)
        {
            if (string.IsNullOrWhiteSpace(rule.TermText))
            {
                continue;
            }

            var key = (rule.TermText.Trim().ToLowerInvariant(), rule.RuleType);
            if (!merged.TryGetValue(key, out var existing) || (rule.IsProjectOverride && !existing.IsProjectOverride))
            {
                merged[key] = rule with { TermText = rule.TermText.Trim() };
            }
        }

        foreach (var spec in merged.Values)
        {
            Insert(spec);
        }

        BuildFailureLinks();
    }

    public GlossaryMatchSummary Match(string text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return new GlossaryMatchSummary([], [], [], []);
        }

        var rawHits = ScanMatches(text);
        var resolved = ResolveOverlaps(rawHits);
        var nonTranslatable = new List<string>();
        var approved = new List<(string, string)>();
        var forbidden = new List<string>();

        foreach (var hit in resolved)
        {
            if (hit.Rule.RuleType is GlossaryRuleType.NonTranslatable or GlossaryRuleType.ProtectedSymbol)
            {
                nonTranslatable.Add(text.Substring(hit.StartIndex, hit.Length));
            }
            else if (hit.Rule.RuleType == GlossaryRuleType.ApprovedEquivalent && !string.IsNullOrWhiteSpace(hit.Rule.ApprovedTranslation))
            {
                approved.Add((hit.Rule.TermText, hit.Rule.ApprovedTranslation!));
            }
            else if (hit.Rule.RuleType == GlossaryRuleType.Forbidden)
            {
                forbidden.Add(hit.Rule.TermText);
            }
        }

        return new GlossaryMatchSummary(
            resolved,
            nonTranslatable.Distinct(StringComparer.Ordinal).ToArray(),
            approved.Distinct().ToArray(),
            forbidden.Distinct(StringComparer.OrdinalIgnoreCase).ToArray());
    }
}
