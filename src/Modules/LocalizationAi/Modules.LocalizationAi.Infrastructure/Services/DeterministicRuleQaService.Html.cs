namespace Modules.LocalizationAi.Infrastructure.Services;

public sealed partial class DeterministicRuleQaService
{
    [GeneratedRegex(@"</?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*?)/?>", RegexOptions.CultureInvariant)]
    private static partial Regex HtmlTagRegex();

    [GeneratedRegex(@"\bhref\s*=\s*(?:""([^""]*)""|'([^']*)'|([^\s>]+))", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex HrefAttributeRegex();

    [GeneratedRegex(@"<[^>]+>", RegexOptions.CultureInvariant)]
    private static partial Regex StripHtmlRegex();

    private static void EvaluateMaxLength(RuleQaEvaluationRequest request, string targetText, List<RuleQaFlag> flags)
    {
        if (request.MaxCharacterLimit is not > 0)
        {
            return;
        }

        var measuredLength = request.IsHtml
            ? StripHtmlRegex().Replace(targetText, string.Empty).Length
            : targetText.Length;

        if (measuredLength > request.MaxCharacterLimit.Value)
        {
            flags.Add(new RuleQaFlag(
                RuleQaCode.MaxLengthExceeded,
                RuleQaSeverity.Warning,
                null,
                $"Target length ({measuredLength}) exceeds recommended limit ({request.MaxCharacterLimit.Value})."));
        }
    }

    private static List<string> ExtractHtmlTagSummaries(string html)
    {
        var list = new List<string>();
        foreach (Match match in HtmlTagRegex().Matches(html))
        {
            list.Add(match.Value);
        }

        return list;
    }

    private static void EvaluateHtmlParity(string sourceHtml, string targetHtml, List<RuleQaFlag> flags)
    {
        var sourceStructure = ParseHtmlStructure(sourceHtml);
        var targetStructure = ParseHtmlStructure(targetHtml);

        if (!targetStructure.IsBalanced)
        {
            flags.Add(new RuleQaFlag(
                RuleQaCode.HtmlTagMismatch,
                RuleQaSeverity.Error,
                targetStructure.UnbalancedTag,
                $"Target HTML has unbalanced tag structure near '<{targetStructure.UnbalancedTag}>'."));
            return;
        }

        if (!sourceStructure.TagSequence.SequenceEqual(targetStructure.TagSequence, StringComparer.OrdinalIgnoreCase))
        {
            flags.Add(new RuleQaFlag(
                RuleQaCode.HtmlTagMismatch,
                RuleQaSeverity.Error,
                null,
                $"HTML tag structure mismatch (expected [{string.Join(", ", sourceStructure.TagSequence)}], found [{string.Join(", ", targetStructure.TagSequence)}])."));
            return;
        }

        if (!sourceStructure.Hrefs.SequenceEqual(targetStructure.Hrefs, StringComparer.Ordinal))
        {
            flags.Add(new RuleQaFlag(
                RuleQaCode.HtmlTagMismatch,
                RuleQaSeverity.Error,
                targetStructure.Hrefs.Count > 0 ? targetStructure.Hrefs[0] : null,
                "HTML anchor href attribute does not match en-US source."));
        }
    }

    private static HtmlStructureResult ParseHtmlStructure(string html)
    {
        var stack = new Stack<string>();
        var sequence = new List<string>();
        var hrefs = new List<string>();
        var voidTags = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "br", "hr", "img", "input" };

        foreach (Match match in HtmlTagRegex().Matches(html))
        {
            var raw = match.Value;
            var tagName = match.Groups[1].Value.ToLowerInvariant();
            var attributes = match.Groups[2].Value;
            var isClosing = raw.StartsWith("</", StringComparison.Ordinal);
            var isSelfClosing = raw.EndsWith("/>", StringComparison.Ordinal) || voidTags.Contains(tagName);

            if (isClosing)
            {
                sequence.Add($"/{tagName}");
                if (stack.Count == 0 || !string.Equals(stack.Peek(), tagName, StringComparison.OrdinalIgnoreCase))
                {
                    return new HtmlStructureResult(false, tagName, sequence, hrefs);
                }

                stack.Pop();
            }
            else
            {
                sequence.Add(tagName);
                if (!isSelfClosing)
                {
                    stack.Push(tagName);
                }

                var hrefMatch = HrefAttributeRegex().Match(attributes);
                if (hrefMatch.Success)
                {
                    var hrefValue = hrefMatch.Groups[1].Success ? hrefMatch.Groups[1].Value
                        : hrefMatch.Groups[2].Success ? hrefMatch.Groups[2].Value
                        : hrefMatch.Groups[3].Value;
                    hrefs.Add(hrefValue);
                }
            }
        }

        return stack.Count > 0
            ? new HtmlStructureResult(false, stack.Peek(), sequence, hrefs)
            : new HtmlStructureResult(true, null, sequence, hrefs);
    }

    private sealed record HtmlStructureResult(
        bool IsBalanced,
        string? UnbalancedTag,
        IReadOnlyList<string> TagSequence,
        IReadOnlyList<string> Hrefs);
}
