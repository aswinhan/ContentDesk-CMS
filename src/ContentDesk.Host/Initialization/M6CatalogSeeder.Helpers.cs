namespace ContentDesk.Host.Initialization;

internal static partial class M6CatalogSeeder
{
    private static void SeedDevelopmentSvgs(ContentCatalogDbContext dbContext, DateTimeOffset utcNow)
    {
        const string threePhaseEnUs = "<svg viewBox=\"0 0 260 140\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"130\" cy=\"70\" r=\"36\" stroke=\"currentColor\" stroke-width=\"2\" fill=\"none\"/><path d=\"M130 34 L130 70 M130 70 L98 90 M130 70 L162 90\" stroke=\"#E0000D\" stroke-width=\"2.5\" stroke-linecap=\"round\"/><text x=\"16\" y=\"24\" font-size=\"10\" font-family=\"monospace\" fill=\"currentColor\">L1/L2/L3 Supply</text></svg>";
        const string threePhaseDeDe = "<svg viewBox=\"0 0 260 140\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"130\" cy=\"70\" r=\"36\" stroke=\"currentColor\" stroke-width=\"2\" fill=\"none\"/><path d=\"M130 34 L130 70 M130 70 L98 90 M130 70 L162 90\" stroke=\"#E0000D\" stroke-width=\"2.5\" stroke-linecap=\"round\"/><text x=\"16\" y=\"24\" font-size=\"10\" font-family=\"monospace\" fill=\"currentColor\">L1/L2/L3 Netz</text></svg>";
        const string dcBusEnUs = "<svg viewBox=\"0 0 240 120\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M24 34 H216 M24 86 H216\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/><text x=\"106\" y=\"64\" font-size=\"10\" font-family=\"monospace\" fill=\"currentColor\">C_bus</text></svg>";

        SeedSvg(dbContext, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId, M5SeedIds.ContainerZeldaStageMotorWiringId,
            "diagram.wiring.three_phase_400v", "3-Phase Motor Star Schematic (400V)",
            [("en-US", threePhaseEnUs), ("de-DE", threePhaseDeDe)]);

        SeedSvg(dbContext, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId, M5SeedIds.ContainerZeldaStageMotorWiringId,
            "diagram.inverter.dc_bus_layout", "Inverter DC Bus Capacitor Layout",
            [("en-US", dcBusEnUs)]);

        SeedSvg(dbContext, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaProdV2Id, M5SeedIds.ContainerZeldaProdV2MotorWiringId,
            "diagram.wiring.three_phase_400v", "3-Phase Motor Star Schematic (400V)",
            [("en-US", threePhaseEnUs), ("de-DE", threePhaseDeDe)]);

        SeedSvg(dbContext, utcNow, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectStageId, M5SeedIds.ContainerGoSelectStageCheckoutId,
            "diagram.goselect.frame_dimensions", "Drive Frame Mounting Dimensions",
            [("en-US", dcBusEnUs)]);

        SeedSvg(dbContext, utcNow, M5SeedIds.ProjectServoId, M5SeedIds.EnvServoStageId, M5SeedIds.ContainerServoStageTuningId,
            "diagram.servo.encoder_pinout", "M12 Encoder Connector Pinout",
            [("en-US", threePhaseEnUs)]);
    }

    private static void SeedStaticText(
        ContentCatalogDbContext dbContext,
        IDeterministicRuleQaService ruleQaService,
        DateTimeOffset utcNow,
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string keyIdentifier,
        string enUsValue,
        int maxLength,
        (string Locale, string Value, TranslationStatus Status, byte Confidence)[] targets)
    {
        var extracted = ruleQaService.ExtractProtectedTokens(enUsValue);
        var key = StaticTextKey.Create(
            Guid.NewGuid(), projectId, environmentId, containerId,
            keyIdentifier, $"Seeded industrial string for {keyIdentifier}", maxLength,
            ContentFormatMode.PlainText, JsonSerializer.Serialize(extracted.Tokens, JsonOptions), enUsValue, utcNow);
        dbContext.StaticTextKeys.Add(key);

        var enVal = StaticTextValue.Create(
            Guid.NewGuid(), key.Id, projectId, environmentId,
            "en-US", enUsValue, TranslationStatus.Published, 100, "[]", M5SeedIds.UserAswinId, utcNow);
        dbContext.StaticTextValues.Add(enVal);
        dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
            Guid.NewGuid(), enVal.Id, 1, enUsValue, TranslationStatus.Published,
            M5SeedIds.UserAswinId, RevisionActorType.Human, "Initial development seed", utcNow));

        foreach (var (locale, value, status, confidence) in targets)
        {
            var flags = ruleQaService.Evaluate(new RuleQaEvaluationRequest(enUsValue, value, false, maxLength));
            var targetVal = StaticTextValue.Create(
                Guid.NewGuid(), key.Id, projectId, environmentId,
                locale, value, status, confidence, JsonSerializer.Serialize(flags, JsonOptions), M5SeedIds.UserFyodorId, utcNow);
            dbContext.StaticTextValues.Add(targetVal);
            dbContext.StaticTextValueRevisions.Add(StaticTextValueRevision.Create(
                Guid.NewGuid(), targetVal.Id, 1, value, status,
                M5SeedIds.UserFyodorId, RevisionActorType.Human, "Initial development seed", utcNow));
        }
    }

    private static void SeedSvg(
        ContentCatalogDbContext dbContext,
        DateTimeOffset utcNow,
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string keyIdentifier,
        string description,
        (string Locale, string RawSvg)[] variants)
    {
        var key = SvgImageKey.Create(Guid.NewGuid(), projectId, environmentId, containerId, keyIdentifier, description, utcNow);
        dbContext.SvgImageKeys.Add(key);

        foreach (var (locale, rawSvg) in variants)
        {
            var sanitized = SvgSanitizerService.ValidateAndSanitize(rawSvg, $"{locale}.svg", "image/svg+xml").Value;
            dbContext.SvgImageVariants.Add(SvgImageVariant.Create(
                Guid.NewGuid(), key.Id, projectId, environmentId, locale,
                sanitized.SanitizedXml, sanitized.Sha256Checksum, sanitized.ByteSize,
                $"{keyIdentifier}.{locale}.svg", M5SeedIds.UserAswinId, utcNow));
        }
    }
}
