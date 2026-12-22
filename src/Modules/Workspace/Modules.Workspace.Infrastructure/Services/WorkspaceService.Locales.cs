namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService
{
    public async Task<IReadOnlyList<SupportedLocaleDto>> GetLocalesAsync(CancellationToken cancellationToken = default)
    {
        var locales = await dbContext.SupportedLocales
            .AsNoTracking()
            .OrderByDescending(locale => locale.IsMandatoryBase)
            .ThenBy(locale => locale.LocaleCode)
            .ToListAsync(cancellationToken);

        return locales.Select(MapLocaleDto).ToArray();
    }

    public async Task<Result<IReadOnlyList<SupportedLocaleDto>>> ReplaceLocalesAsync(
        IReadOnlyList<SupportedLocaleInputDto> locales,
        CancellationToken cancellationToken = default)
    {
        var existing = await dbContext.SupportedLocales.ToListAsync(cancellationToken);
        foreach (var row in existing.Where(item => !item.IsMandatoryBase))
        {
            dbContext.SupportedLocales.Remove(row);
        }

        var baseRow = existing.FirstOrDefault(item => item.IsMandatoryBase);
        if (baseRow is null)
        {
            dbContext.SupportedLocales.Add(SupportedLocale.Create(
                SupportedLocale.MandatoryBaseCode, "English (United States)", isMandatoryBase: true, [], isActive: true));
        }

        foreach (var input in locales)
        {
            if (string.Equals(input.Code.Trim(), SupportedLocale.MandatoryBaseCode, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (dbContext.SupportedLocales.Local.Any(l => string.Equals(l.LocaleCode, input.Code.Trim(), StringComparison.OrdinalIgnoreCase)))
            {
                continue;
            }

            dbContext.SupportedLocales.Add(SupportedLocale.Create(
                input.Code, input.Name, isMandatoryBase: false, input.FallbackChain, input.IsActive));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(await GetLocalesAsync(cancellationToken));
    }

    public async Task<Result<SupportedLocaleDto>> AddLocaleAsync(
        string code,
        string name,
        IReadOnlyList<string> fallbackChain,
        CancellationToken cancellationToken = default)
    {
        var trimmedCode = code.Trim();
        var exists = await dbContext.SupportedLocales.AsNoTracking()
            .AnyAsync(locale => locale.LocaleCode == trimmedCode, cancellationToken);

        if (exists)
        {
            return Result.Failure<SupportedLocaleDto>(Error.Conflict("Workspace.DuplicateLocale", $"Locale '{trimmedCode}' already exists."));
        }

        var entity = SupportedLocale.Create(trimmedCode, name, isMandatoryBase: false, fallbackChain, isActive: true);
        dbContext.SupportedLocales.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Result.Success(MapLocaleDto(entity));
    }

    public async Task<Result<SupportedLocaleDto>> UpdateLocaleAsync(
        string code,
        bool? isActive,
        IReadOnlyList<string>? fallbackChain,
        CancellationToken cancellationToken = default)
    {
        var entity = await dbContext.SupportedLocales
            .FirstOrDefaultAsync(locale => locale.LocaleCode == code, cancellationToken);

        if (entity is null)
        {
            return Result.Failure<SupportedLocaleDto>(Error.NotFound("Workspace.LocaleNotFound", $"Locale '{code}' was not found."));
        }

        if (entity.IsMandatoryBase)
        {
            return Result.Failure<SupportedLocaleDto>(
                Error.Validation("Workspace.LockedBaseLocale", "en-US is permanently locked as Mandatory Base and cannot be modified."));
        }

        entity.Update(null, isActive, fallbackChain);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Result.Success(MapLocaleDto(entity));
    }

    private static SupportedLocaleDto MapLocaleDto(SupportedLocale locale) =>
        new(locale.LocaleCode, locale.DisplayName, locale.GetFallbackChain(), locale.IsMandatoryBase, locale.IsActive);
}