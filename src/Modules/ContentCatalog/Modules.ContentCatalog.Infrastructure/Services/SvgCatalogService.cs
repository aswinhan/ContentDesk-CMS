namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SvgCatalogService(
    ContentCatalogDbContext dbContext,
    IWorkspacePublicApi workspacePublicApi,
    IActivityAuditPublicApi auditApi,
    IDeliveryWebhookPublisher webhookPublisher,
    ICurrentUserContext currentUserContext,
    CatalogGuardHelper guardHelper) : ISvgCatalogService
{
    private async Task<IReadOnlyList<string>> GetProjectTargetLocalesAsync(int localeCount, CancellationToken ct)
    {
        var supported = await workspacePublicApi.GetActiveSupportedLocalesAsync(ct);
        return supported
            .Where(l => !l.IsMandatoryBase)
            .Take(Math.Max(1, localeCount))
            .Select(l => l.LocaleCode)
            .ToArray();
    }

    private static SvgAssetDto MapToDto(
        SvgImageKey key,
        IReadOnlyList<SvgImageVariant> variants,
        IReadOnlyList<string> targetLocales,
        DateTimeOffset weekCutoff)
    {
        var enUsVariant = variants.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase));
        var localeSvgs = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var localizedLocales = new List<string>();

        foreach (var variant in variants)
        {
            if (string.Equals(variant.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            localeSvgs[variant.LocaleCode] = variant.SanitizedSvgXml;
            localizedLocales.Add(variant.LocaleCode);
        }

        var localizedSet = new HashSet<string>(localizedLocales, StringComparer.OrdinalIgnoreCase);
        var fallbackLocales = targetLocales.Where(loc => !localizedSet.Contains(loc)).ToArray();
        var latestUpdate = variants.Count > 0
            ? variants.Max(v => v.UploadedAtUtc)
            : (key.UpdatedAtUtc ?? key.CreatedAtUtc);

        return new SvgAssetDto(
            key.Id.ToString("D"),
            key.ProjectId.ToString("D"),
            key.EnvironmentId.ToString("D"),
            key.ContainerId.ToString("D"),
            key.KeyIdentifier,
            key.Description,
            enUsVariant is null ? 0 : Math.Round(enUsVariant.ByteSize / 1024.0, 2),
            latestUpdate >= weekCutoff,
            enUsVariant?.Sha256Checksum ?? string.Empty,
            enUsVariant?.SanitizedSvgXml ?? string.Empty,
            localeSvgs,
            localizedLocales,
            fallbackLocales,
            latestUpdate.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture));
    }
}
