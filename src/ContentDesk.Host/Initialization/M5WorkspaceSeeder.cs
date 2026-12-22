namespace ContentDesk.Host.Initialization;

internal static partial class M5WorkspaceSeeder
{
    public static async Task SeedAlwaysAsync(
        WorkspaceDbContext dbContext,
        CancellationToken cancellationToken)
    {
        if (await dbContext.SupportedLocales.AnyAsync(cancellationToken))
        {
            return;
        }

        var locales = new[]
        {
            SupportedLocale.Create("en-US", "English (United States)", isMandatoryBase: true, [], isActive: true),
            SupportedLocale.Create("de-DE", "German (Germany)", false, ["en-US"], true),
            SupportedLocale.Create("fr-FR", "French (France)", false, ["en-US"], true),
            SupportedLocale.Create("fr-CA", "French (Canada)", false, ["fr-FR", "en-US"], true),
            SupportedLocale.Create("es-ES", "Spanish (Spain)", false, ["en-US"], true),
            SupportedLocale.Create("ja-JP", "Japanese (Japan)", false, ["en-US"], true),
            SupportedLocale.Create("zh-CN", "Chinese (Simplified)", false, ["en-US"], true),
            SupportedLocale.Create("it-IT", "Italian (Italy)", false, ["en-US"], true),
            SupportedLocale.Create("pt-BR", "Portuguese (Brazil)", false, ["en-US"], true),
            SupportedLocale.Create("ko-KR", "Korean (South Korea)", false, ["en-US"], true),
            SupportedLocale.Create("nl-NL", "Dutch (Netherlands)", false, ["en-US"], true),
            SupportedLocale.Create("sv-SE", "Swedish (Sweden)", false, ["en-US"], true),
            SupportedLocale.Create("pl-PL", "Polish (Poland)", false, ["en-US"], true),
            SupportedLocale.Create("fi-FI", "Finnish (Finland)", false, ["en-US"], true)
        };

        dbContext.SupportedLocales.AddRange(locales);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}