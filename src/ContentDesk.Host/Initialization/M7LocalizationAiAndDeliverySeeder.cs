namespace ContentDesk.Host.Initialization;

internal static class M7LocalizationAiAndDeliverySeeder
{
    public static async Task SeedAlwaysAsync(
        LocalizationAiDbContext aiDb,
        DeliveryDbContext deliveryDb,
        TimeProvider timeProvider,
        CancellationToken cancellationToken)
    {
        var utcNow = timeProvider.GetUtcNow();

        if (!await aiDb.AiProviderConfigurations.AnyAsync(c => c.Id == AiProviderConfiguration.WellKnownId, cancellationToken))
        {
            aiDb.AiProviderConfigurations.Add(AiProviderConfiguration.CreateDefault(utcNow));
            await aiDb.SaveChangesAsync(cancellationToken);
        }

        if (!await deliveryDb.WebhookAllowedHosts.AnyAsync(cancellationToken))
        {
            deliveryDb.WebhookAllowedHosts.AddRange(
                WebhookAllowedHost.Create(Guid.NewGuid(), "hooks.abb.com", M5SeedIds.UserAswinId, utcNow),
                WebhookAllowedHost.Create(Guid.NewGuid(), "*.abb.com", M5SeedIds.UserAswinId, utcNow));
            await deliveryDb.SaveChangesAsync(cancellationToken);
        }
    }

    public static async Task SeedDevelopmentAsync(
        LocalizationAiDbContext aiDb,
        DeliveryDbContext deliveryDb,
        TimeProvider timeProvider,
        CancellationToken cancellationToken)
    {
        var utcNow = timeProvider.GetUtcNow();

        if (!await aiDb.GlossaryTerms.IgnoreQueryFilters().AnyAsync(cancellationToken))
        {
            aiDb.GlossaryTerms.AddRange(
                GlossaryTerm.Create(Guid.NewGuid(), GlossaryScopeType.Global, null, "Zelda",
                    GlossaryRuleType.NonTranslatable, "{\"de-DE\":\"Zelda\",\"fr-FR\":\"Zelda\",\"ja-JP\":\"Zelda\"}",
                    null, "Brand", utcNow, usageCount: 628),
                GlossaryTerm.Create(Guid.NewGuid(), GlossaryScopeType.Global, null, "Drive Sizing",
                    GlossaryRuleType.ApprovedEquivalent, "{\"de-DE\":\"Antriebsauslegung\",\"fr-FR\":\"Dimensionnement\"}",
                    null, "Drives", utcNow, usageCount: 318),
                GlossaryTerm.Create(Guid.NewGuid(), GlossaryScopeType.ProjectOverride, M5SeedIds.ProjectZeldaId, "Drive Sizing",
                    GlossaryRuleType.ApprovedEquivalent, "{\"de-DE\":\"Zelda-Antriebsdimensionierung\",\"fr-FR\":\"Dimensionnement Zelda\"}",
                    null, "Drives", utcNow, usageCount: 84),
                GlossaryTerm.Create(Guid.NewGuid(), GlossaryScopeType.Global, null, "Cheap",
                    GlossaryRuleType.Forbidden, "{\"en-US\":\"Standard / Entry\",\"de-DE\":\"Standard / Basis\"}",
                    "Standard / Entry", "Brand Tone", utcNow, usageCount: 19));

            await aiDb.SaveChangesAsync(cancellationToken);
        }

        if (!await aiDb.TranslationMemoryEntries.AnyAsync(cancellationToken))
        {
            const string source1 = "Calculate rotor flux λ = 2π · f · {inertia} in wizard.";
            const string source2 = "Export {count} drive items to BOM sheet.";

            aiDb.TranslationMemoryEntries.AddRange(
                TranslationMemoryEntry.Create(Guid.NewGuid(), GlossaryScopeType.ProjectOverride, M5SeedIds.ProjectZeldaId,
                    "en-US", "de-DE", TranslationTextNormalizer.ComputeSourceHash(source1),
                    source1, "Rotorfluss λ = 2π · f · {inertia} im Assistenten berechnen.",
                    M5SeedIds.UserFyodorId, "Fyodor Dostoevsky", utcNow, usageCount: 142),
                TranslationMemoryEntry.Create(Guid.NewGuid(), GlossaryScopeType.Global, null,
                    "en-US", "de-DE", TranslationTextNormalizer.ComputeSourceHash(source2),
                    source2, "{count} Antriebspositionen in Stückliste exportieren.",
                    M5SeedIds.UserFyodorId, "Fyodor Dostoevsky", utcNow, usageCount: 386));

            await aiDb.SaveChangesAsync(cancellationToken);
        }

        if (!await deliveryDb.ApiAccessTokens.AnyAsync(cancellationToken))
        {
            const string zeldaProdDevToken = "cd_live_devseed1_zelda_prod_token_001";
            deliveryDb.ApiAccessTokens.Add(ApiAccessToken.Create(
                Guid.NewGuid(),
                "Zelda Web Prod Delivery",
                M5SeedIds.ProjectZeldaId,
                TokenScopeType.ProductionAlias,
                null,
                "● production alias",
                TokenAccessMode.ReadOnly,
                "cd_live",
                "cd_live_••••eed1",
                ApiAccessToken.ComputeSha256Hash(zeldaProdDevToken),
                M5SeedIds.UserAswinId,
                utcNow,
                initialHitCount: 312450));

            await deliveryDb.SaveChangesAsync(cancellationToken);
        }
    }
}
