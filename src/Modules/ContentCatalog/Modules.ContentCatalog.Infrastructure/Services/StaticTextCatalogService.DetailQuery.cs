namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class StaticTextCatalogService
{
    public async Task<Result<StaticTextDetailResponseDto>> GetStaticTextDetailAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, null, enforceHotfixGuard: false, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<StaticTextDetailResponseDto>(scopeResult.Error);
        }

        var key = await dbContext.StaticTextKeys.AsNoTracking()
            .FirstOrDefaultAsync(k => k.Id == keyId && k.ContainerId == containerId, cancellationToken);

        if (key is null)
        {
            return Result.Failure<StaticTextDetailResponseDto>(
                Error.NotFound("Catalog.StaticTextKeyNotFound", "StaticText key was not found."));
        }

        var values = await dbContext.StaticTextValues.AsNoTracking()
            .Where(v => v.StaticTextKeyId == key.Id)
            .ToListAsync(cancellationToken);

        var supportedLocales = await workspacePublicApi.GetActiveSupportedLocalesAsync(cancellationToken);
        var targetLocales = supportedLocales
            .Where(l => !l.IsMandatoryBase)
            .Take(Math.Max(1, scopeResult.Value.Project.LocaleCount))
            .Select(l => l.LocaleCode)
            .ToArray();

        var history = await LoadHistoryInternalAsync(values, cancellationToken);
        return Result.Success(new StaticTextDetailResponseDto(MapToDto(key, values), targetLocales, history, []));
    }

    public async Task<Result<IReadOnlyList<StaticTextVersionDto>>> GetHistoryAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        Guid keyId,
        CancellationToken cancellationToken = default)
    {
        var scopeResult = await guardHelper.ValidateScopeAndHotfixAsync(
            projectId, environmentId, containerId, null, enforceHotfixGuard: false, cancellationToken);
        if (scopeResult.IsFailure)
        {
            return Result.Failure<IReadOnlyList<StaticTextVersionDto>>(scopeResult.Error);
        }

        var key = await dbContext.StaticTextKeys.AsNoTracking()
            .FirstOrDefaultAsync(k => k.Id == keyId && k.ContainerId == containerId, cancellationToken);

        if (key is null)
        {
            return Result.Failure<IReadOnlyList<StaticTextVersionDto>>(
                Error.NotFound("Catalog.StaticTextKeyNotFound", "StaticText key was not found."));
        }

        var values = await dbContext.StaticTextValues.AsNoTracking()
            .Where(v => v.StaticTextKeyId == key.Id)
            .ToListAsync(cancellationToken);

        return Result.Success(await LoadHistoryInternalAsync(values, cancellationToken));
    }

    private async Task<IReadOnlyList<StaticTextVersionDto>> LoadHistoryInternalAsync(
        IReadOnlyList<StaticTextValue> values,
        CancellationToken cancellationToken)
    {
        var valueIds = values.Select(v => v.Id).ToArray();
        var valueLocaleMap = values.ToDictionary(v => v.Id, v => v.LocaleCode);
        var currentEnUs = values.FirstOrDefault(v => v.LocaleCode == "en-US")?.ValueText ?? string.Empty;

        var revisions = valueIds.Length == 0
            ? []
            : await dbContext.StaticTextValueRevisions.AsNoTracking()
                .Where(r => valueIds.Contains(r.StaticTextValueId))
                .OrderByDescending(r => r.Version)
                .ThenByDescending(r => r.CreatedAtUtc)
                .Take(100)
                .ToListAsync(cancellationToken);

        return revisions.Select(r =>
        {
            var locale = valueLocaleMap.GetValueOrDefault(r.StaticTextValueId, "en-US");
            return new StaticTextVersionDto(
                r.Version,
                r.CreatedAtUtc.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
                r.ChangedByUserId?.ToString("D") ?? "System",
                r.Status.ToString().ToLowerInvariant(),
                r.ChangeReason ?? (r.Version == 1 ? "Initial en-US base key creation" : "Translation updated"),
                locale == "en-US" ? r.ValueText : currentEnUs,
                locale,
                r.ValueText,
                r.ChangedByActorType.ToString());
        }).ToArray();
    }
}
