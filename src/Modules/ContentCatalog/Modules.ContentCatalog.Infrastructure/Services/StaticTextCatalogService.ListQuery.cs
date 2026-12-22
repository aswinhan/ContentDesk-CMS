namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class StaticTextCatalogService
{
    public async Task<Result<StaticTextListResponseDto>> ListStaticTextsAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string? search,
        string? status,
        string? locale,
        string? cursor,
        int limit,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, null, enforceHotfixGuard: false, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<StaticTextListResponseDto>(scopeResult.Error);
        }

        var normalizedLimit = Math.Clamp(limit, 1, 200);
        var keyQuery = dbContext.StaticTextKeys.AsNoTracking()
            .Where(k => k.ProjectId == projectId && k.EnvironmentId == environmentId && k.ContainerId == containerId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            keyQuery = keyQuery.Where(k =>
                k.KeyIdentifier.Contains(term) ||
                dbContext.StaticTextValues.Any(v => v.StaticTextKeyId == k.Id && v.ValueText.Contains(term)));
        }

        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "all", StringComparison.OrdinalIgnoreCase))
        {
            var normalizedStatus = status.Trim().ToLowerInvariant();
            var hasLocaleFilter = !string.IsNullOrWhiteSpace(locale) && !string.Equals(locale, "all", StringComparison.OrdinalIgnoreCase);

            keyQuery = normalizedStatus switch
            {
                "published" => keyQuery.Where(k => dbContext.StaticTextValues.Any(v =>
                    v.StaticTextKeyId == k.Id && v.Status == TranslationStatus.Published && (!hasLocaleFilter || v.LocaleCode == locale))),
                "ai_draft" => keyQuery.Where(k => dbContext.StaticTextValues.Any(v =>
                    v.StaticTextKeyId == k.Id && v.Status == TranslationStatus.AiDraft && (!hasLocaleFilter || v.LocaleCode == locale))),
                "needs_review" => keyQuery.Where(k => dbContext.StaticTextValues.Any(v =>
                    v.StaticTextKeyId == k.Id && (v.Status == TranslationStatus.NeedsReview || v.IsOutdated) && (!hasLocaleFilter || v.LocaleCode == locale))),
                "missing" => hasLocaleFilter
                    ? keyQuery.Where(k => !dbContext.StaticTextValues.Any(v => v.StaticTextKeyId == k.Id && v.LocaleCode == locale && v.ValueText != string.Empty))
                    : keyQuery.Where(k => dbContext.StaticTextValues.Count(v => v.StaticTextKeyId == k.Id && v.LocaleCode != "en-US" && v.ValueText != string.Empty) < 12),
                _ => keyQuery
            };
        }

        var total = await keyQuery.CountAsync(cancellationToken);

        if (TryParseCursor(cursor, out var cursorTime, out var cursorId))
        {
            keyQuery = keyQuery.Where(k =>
                (k.UpdatedAtUtc ?? k.CreatedAtUtc) < cursorTime ||
                ((k.UpdatedAtUtc ?? k.CreatedAtUtc) == cursorTime && k.Id.CompareTo(cursorId) < 0));
        }

        var keys = await keyQuery
            .OrderByDescending(k => k.UpdatedAtUtc ?? k.CreatedAtUtc)
            .ThenByDescending(k => k.Id)
            .Take(normalizedLimit)
            .ToListAsync(cancellationToken);

        var keyIds = keys.Select(k => k.Id).ToArray();
        var values = keyIds.Length == 0
            ? []
            : await dbContext.StaticTextValues.AsNoTracking()
                .Where(v => keyIds.Contains(v.StaticTextKeyId))
                .ToListAsync(cancellationToken);

        var valuesLookup = values.GroupBy(v => v.StaticTextKeyId).ToDictionary(g => g.Key, g => (IReadOnlyList<StaticTextValue>)g.ToList());
        var items = keys.Select(k => MapToDto(k, valuesLookup.GetValueOrDefault(k.Id, []))).ToArray();

        string? nextCursor = null;
        if (keys.Count == normalizedLimit)
        {
            var last = keys[^1];
            var lastStamp = last.UpdatedAtUtc ?? last.CreatedAtUtc;
            nextCursor = $"{lastStamp.UtcTicks}:{last.Id:N}";
        }

        return Result.Success(new StaticTextListResponseDto(items, total, nextCursor));
    }

    private static bool TryParseCursor(string? cursor, out DateTimeOffset timestamp, out Guid keyId)
    {
        timestamp = default;
        keyId = Guid.Empty;
        if (string.IsNullOrWhiteSpace(cursor))
        {
            return false;
        }

        var parts = cursor.Split(':', 2);
        return parts.Length == 2 &&
               long.TryParse(parts[0], NumberStyles.Integer, CultureInfo.InvariantCulture, out var ticks) &&
               Guid.TryParse(parts[1], out keyId) &&
               (timestamp = new DateTimeOffset(ticks, TimeSpan.Zero)) != default;
    }
}
