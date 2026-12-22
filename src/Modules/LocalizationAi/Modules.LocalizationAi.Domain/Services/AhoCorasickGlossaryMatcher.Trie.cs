using Modules.LocalizationAi.Domain.Entities;

namespace Modules.LocalizationAi.Domain.Services;

public sealed partial class AhoCorasickGlossaryMatcher
{
    private List<GlossaryMatchHit> ScanMatches(string text)
    {
        var rawHits = new List<GlossaryMatchHit>();
        var current = _root;
        for (var index = 0; index < text.Length; index++)
        {
            var ch = char.ToLowerInvariant(text[index]);
            while (current != _root && !current.Children.ContainsKey(ch))
            {
                current = current.Fail!;
            }

            if (current.Children.TryGetValue(ch, out var next))
            {
                current = next;
            }

            if (current.Outputs is null)
            {
                continue;
            }

            foreach (var rule in current.Outputs)
            {
                var start = index - rule.TermText.Length + 1;
                if (PassesBoundaryCheck(text, start, rule.TermText.Length, rule.TermText))
                {
                    rawHits.Add(new GlossaryMatchHit(start, rule.TermText.Length, rule));
                }
            }
        }

        return rawHits;
    }

    private void Insert(GlossaryRuleSpec spec)
    {
        var node = _root;
        foreach (var rawChar in spec.TermText)
        {
            var ch = char.ToLowerInvariant(rawChar);
            if (!node.Children.TryGetValue(ch, out var child))
            {
                child = new TrieNode();
                node.Children[ch] = child;
            }

            node = child;
        }

        node.Outputs ??= [];
        node.Outputs.Add(spec);
    }

    private void BuildFailureLinks()
    {
        var queue = new Queue<TrieNode>();
        foreach (var child in _root.Children.Values)
        {
            child.Fail = _root;
            queue.Enqueue(child);
        }

        while (queue.Count > 0)
        {
            var current = queue.Dequeue();
            foreach (var (ch, target) in current.Children)
            {
                var fallback = current.Fail;
                while (fallback is not null && !fallback.Children.ContainsKey(ch))
                {
                    fallback = fallback.Fail;
                }

                target.Fail = fallback is not null && fallback.Children.TryGetValue(ch, out var nextFail)
                    ? nextFail
                    : _root;

                if (target.Fail.Outputs is not null)
                {
                    target.Outputs ??= [];
                    target.Outputs.AddRange(target.Fail.Outputs);
                }

                queue.Enqueue(target);
            }
        }
    }

    private static bool PassesBoundaryCheck(string text, int start, int length, string term)
    {
        if (term.AsSpan().IndexOfAny(SymbolSet) >= 0)
        {
            return true;
        }

        if (char.IsLetterOrDigit(term[0]) && start > 0 && char.IsLetterOrDigit(text[start - 1]))
        {
            return false;
        }

        var end = start + length;
        if (char.IsLetterOrDigit(term[^1]) && end < text.Length && char.IsLetterOrDigit(text[end]))
        {
            return false;
        }

        return true;
    }

    private static List<GlossaryMatchHit> ResolveOverlaps(List<GlossaryMatchHit> rawHits)
    {
        if (rawHits.Count <= 1)
        {
            return rawHits;
        }

        var ordered = rawHits
            .OrderByDescending(hit => hit.Rule.IsProjectOverride)
            .ThenByDescending(hit => hit.Length)
            .ThenBy(hit => hit.StartIndex);

        var accepted = new List<GlossaryMatchHit>();
        foreach (var candidate in ordered)
        {
            var candidateEnd = candidate.StartIndex + candidate.Length;
            if (!accepted.Any(existing => candidate.StartIndex < existing.StartIndex + existing.Length && candidateEnd > existing.StartIndex))
            {
                accepted.Add(candidate);
            }
        }

        accepted.Sort((left, right) => left.StartIndex.CompareTo(right.StartIndex));
        return accepted;
    }
}
