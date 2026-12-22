namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed class RealEnvironmentReleaseReadinessProvider(
    ContentCatalogDbContext dbContext) : IEnvironmentReleaseReadinessProvider
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<EnvironmentReleaseReadinessResult> GetReadinessAsync(
        Guid projectId,
        Guid environmentId,
        CancellationToken cancellationToken = default)
    {
        var keys = await dbContext.StaticTextKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(k => k.ProjectId == projectId && k.EnvironmentId == environmentId)
            .Select(k => new { k.Id, k.ContainerId })
            .ToListAsync(cancellationToken);

        var values = await dbContext.StaticTextValues
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(v => v.ProjectId == projectId && v.EnvironmentId == environmentId)
            .Select(v => new { v.StaticTextKeyId, v.LocaleCode, v.ValueText, v.RuleQaFlagsJson })
            .ToListAsync(cancellationToken);

        var enUsCoveredKeyIds = values
            .Where(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase) &&
                        !string.IsNullOrWhiteSpace(v.ValueText))
            .Select(v => v.StaticTextKeyId)
            .ToHashSet();

        var uncoveredStaticTextKeys = keys.Count(k => !enUsCoveredKeyIds.Contains(k.Id));

        var blockingErrors = 0;
        foreach (var val in values)
        {
            if (string.IsNullOrWhiteSpace(val.RuleQaFlagsJson) || val.RuleQaFlagsJson == "[]")
            {
                continue;
            }

            try
            {
                var flags = JsonSerializer.Deserialize<RuleQaFlag[]>(val.RuleQaFlagsJson, JsonOptions);
                if (flags is not null)
                {
                    blockingErrors += flags.Count(f => f.Severity == RuleQaSeverity.Error);
                }
            }
            catch (JsonException)
            {
                // Ignore malformed historical JSON payloads
            }
        }

        var svgKeys = await dbContext.SvgImageKeys
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(s => s.ProjectId == projectId && s.EnvironmentId == environmentId)
            .Select(s => new { s.Id, s.ContainerId })
            .ToListAsync(cancellationToken);

        var svgVariants = await dbContext.SvgImageVariants
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(v => v.ProjectId == projectId && v.EnvironmentId == environmentId)
            .Select(v => new { v.SvgImageKeyId, v.LocaleCode, v.SanitizedSvgXml, v.Sha256Checksum })
            .ToListAsync(cancellationToken);

        var enUsCoveredSvgIds = svgVariants
            .Where(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase) &&
                        !string.IsNullOrWhiteSpace(v.SanitizedSvgXml))
            .Select(v => v.SvgImageKeyId)
            .ToHashSet();

        var uncoveredSvgKeys = svgKeys.Count(s => !enUsCoveredSvgIds.Contains(s.Id));

        var validSanitizedSvgVariants = svgVariants.Count(v =>
            v.Sha256Checksum.Length == 64 &&
            string.Equals(v.Sha256Checksum, CatalogHashHelper.ComputeSha256Hex(v.SanitizedSvgXml), StringComparison.OrdinalIgnoreCase));

        var distinctContainerIds = keys.Select(k => k.ContainerId)
            .Concat(svgKeys.Select(s => s.ContainerId))
            .Distinct()
            .Count();

        return new EnvironmentReleaseReadinessResult(
            RuleQaBlockingErrorCount: blockingErrors,
            UncoveredEnUsKeyCount: uncoveredStaticTextKeys + uncoveredSvgKeys,
            SanitizedSvgCount: validSanitizedSvgVariants,
            ContainerCount: distinctContainerIds,
            StaticTextCount: keys.Count,
            SvgCount: svgKeys.Count);
    }
}
