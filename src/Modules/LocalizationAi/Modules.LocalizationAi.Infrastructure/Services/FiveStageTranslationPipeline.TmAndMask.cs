namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed partial class FiveStageTranslationPipeline
{
    private async Task<(List<TmCandidateHit> Hits, List<PreparedLlmSegment> LlmCandidates)> RunStage1And2Async(
        Guid projectId,
        string targetLocale,
        List<AiSourceKeyDto> keys,
        AhoCorasickGlossaryMatcher matcher,
        CancellationToken cancellationToken)
    {
        var hashMap = keys.ToDictionary(k => k.KeyId, k => TranslationTextNormalizer.ComputeSourceHash(k.EnUsValue));
        var hashes = hashMap.Values.ToList();

        var tmRows = await dbContext.TranslationMemoryEntries
            .Where(tm => tm.SourceLocale == "en-US"
                         && tm.TargetLocale == targetLocale
                         && (tm.ProjectId == projectId || tm.ProjectId == null)
                         && hashes.Contains(tm.SourceTextHash))
            .ToListAsync(cancellationToken);

        var hits = new List<TmCandidateHit>();
        var llmCandidates = new List<PreparedLlmSegment>();

        foreach (var key in keys)
        {
            var glossarySummary = matcher.Match(key.EnUsValue);
            var keyHash = hashMap[key.KeyId];

            var tmMatch = tmRows
                .Where(r => r.SourceTextHash.AsSpan().SequenceEqual(keyHash))
                .OrderByDescending(r => r.ProjectId == projectId)
                .ThenByDescending(r => r.UsageCount)
                .FirstOrDefault();

            if (tmMatch is not null)
            {
                tmMatch.IncrementReuse();
                hits.Add(new TmCandidateHit(key, tmMatch.ApprovedTargetText, glossarySummary));
                continue;
            }

            var masked = SpanTokenMasker.Mask(key.EnUsValue, key.IsHtml, glossarySummary.NonTranslatableSpans);
            llmCandidates.Add(new PreparedLlmSegment(key, glossarySummary, masked));
        }

        if (hits.Count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return (hits, llmCandidates);
    }
}
