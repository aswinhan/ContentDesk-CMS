namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed record StagedExcelImportPayload(
    IReadOnlyList<StagedNewExcelRow> NewKeys,
    IReadOnlyList<StagedTargetAddition> NewTargetAdditions);

internal sealed partial class ExcelRoundtripService(
    ContentCatalogDbContext dbContext,
    IWorkspacePublicApi workspacePublicApi,
    IDeterministicRuleQaService ruleQaService,
    IActivityAuditPublicApi auditApi,
    IDeliveryWebhookPublisher webhookPublisher,
    IPostImportAiQueue postImportAiQueue,
    ICurrentUserContext currentUserContext,
    HybridCache hybridCache,
    CatalogGuardHelper guardHelper) : IExcelRoundtripService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private static string StagedCacheKey(Guid batchId) => $"excel:staged:{batchId:N}";

    public async Task<Result<(byte[] Content, string FileName)>> GenerateSampleTemplateAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        bool includeTargetValues,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, null, enforceHotfixGuard: false, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<(byte[], string)>(scopeResult.Error);
        }

        var (project, _, container, _) = scopeResult.Value;
        var supported = await workspacePublicApi.GetActiveSupportedLocalesAsync(cancellationToken);
        var targetLocales = supported
            .Where(l => !l.IsMandatoryBase)
            .Take(Math.Max(1, project.LocaleCount))
            .Select(l => l.LocaleCode)
            .ToArray();

        var existingKeys = await LoadExistingDbKeysListAsync(containerId, cancellationToken);
        var bytes = ExcelWorkbookHelper.BuildSampleWorkbook(container.Slug, targetLocales, existingKeys, includeTargetValues);
        return Result.Success((bytes, $"{container.Slug}_sample_template.xlsx"));
    }

    private async Task<List<ExistingExcelDbKey>> LoadExistingDbKeysListAsync(
        Guid containerId,
        CancellationToken cancellationToken)
    {
        var keys = await dbContext.StaticTextKeys.AsNoTracking()
            .Where(k => k.ContainerId == containerId)
            .OrderBy(k => k.KeyIdentifier)
            .ToListAsync(cancellationToken);

        var keyIds = keys.Select(k => k.Id).ToArray();
        var values = keyIds.Length == 0
            ? []
            : await dbContext.StaticTextValues.AsNoTracking()
                .Where(v => keyIds.Contains(v.StaticTextKeyId))
                .ToListAsync(cancellationToken);

        var valuesLookup = values.GroupBy(v => v.StaticTextKeyId).ToDictionary(g => g.Key, g => g.ToList());

        return keys.Select(k =>
        {
            var dict = valuesLookup.GetValueOrDefault(k.Id, [])
                .ToDictionary(
                    v => v.LocaleCode,
                    v => new ExistingExcelValueInfo(v.ValueText, v.ValueHash),
                    StringComparer.OrdinalIgnoreCase);

            return new ExistingExcelDbKey(k.Id, k.KeyIdentifier, k.MaxCharacterLimit, k.FormatMode, dict);
        }).ToList();
    }
}
