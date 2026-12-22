namespace ContentDesk.Host.Initialization;

internal static partial class M6CatalogSeeder
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static async Task SeedDevelopmentCatalogAsync(
        ContentCatalogDbContext dbContext,
        IDeterministicRuleQaService ruleQaService,
        TimeProvider timeProvider,
        CancellationToken cancellationToken)
    {
        if (await dbContext.StaticTextKeys.IgnoreQueryFilters().AnyAsync(cancellationToken))
        {
            return;
        }

        var utcNow = timeProvider.GetUtcNow();

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId, M5SeedIds.ContainerZeldaStageDriveSizingId,
            "wizard.torque.formula_hint", "Calculate rotor flux λ = 2π · f · {inertia} in wizard.", 85,
            [
                ("de-DE", "Rotorfluss λ = 2π · f · {inertia} im Assistenten berechnen.", TranslationStatus.Published, 98),
                ("fr-FR", "Calculer le flux rotorique λ = 2π · f · {inertia} dans l'assistant.", TranslationStatus.Approved, 97),
                ("zh-CN", "在向导中计算转子磁通 λ = 2π · f · {inertia}。", TranslationStatus.Approved, 93)
            ]);

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId, M5SeedIds.ContainerZeldaStageDriveSizingId,
            "wizard.header.primary_cta", "Commission Drive {driveModel} ({count} axes)", 65,
            [
                ("de-DE", "Antrieb {driveModel} in Betrieb nehmen ({count} Achsen)", TranslationStatus.Published, 99),
                ("zh-CN", "调试变频器 {driveModel}（{count} 轴）", TranslationStatus.Published, 97)
            ]);

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId, M5SeedIds.ContainerZeldaStageDriveSizingId,
            "wizard.safety.thermal_limit", "Warning: ambient ΔT exceeds {maxTemp}°C; keep resistor ≥ 18Ω.", 90,
            [
                ("de-DE", "Warnung: ΔT überschreitet {maxTemp}°C; Widerstand ≥ 18Ω halten.", TranslationStatus.Published, 98),
                ("fr-FR", "Avertissement : ΔT dépasse {maxTemp}°C ; résistance ≥ 18Ω.", TranslationStatus.Published, 97)
            ]);

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaStageId, M5SeedIds.ContainerZeldaStageDriveSizingId,
            "wizard.step2.cooling_note", "Ensure minimum 150 mm rear airflow clearance for ΔT ≤ 40°C.", 85,
            [
                ("de-DE", "Mindestens 150 mm Abluftabstand für ΔT ≤ 40°C sicherstellen.", TranslationStatus.Approved, 96)
            ]);

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaDevId, M5SeedIds.ContainerZeldaDevDriveSizingId,
            "wizard.torque.formula_hint", "Calculate rotor flux λ = 2π · f · {inertia} in wizard.", 85,
            [
                ("de-DE", "Rotorfluss λ = 2π · f · {inertia} im Assistenten berechnen.", TranslationStatus.Approved, 97)
            ]);

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaDevId, M5SeedIds.ContainerZeldaDevDashboardId,
            "wizard.thermal.derating_alert", "Warning: ambient ΔT exceeds {maxTemp}°C; reduce output current by 15%.", 85,
            [
                ("es-ES", "Advertencia: la temperatura ambiente supera los {maxTemp} C; reduzca la corriente.", TranslationStatus.NeedsReview, 74),
                ("zh-CN", "警告：环境 ΔT 超过 {maxTemp}°C；将输出电流降低 15%。", TranslationStatus.AiDraft, 93)
            ]);

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectZeldaId, M5SeedIds.EnvZeldaProdV2Id, M5SeedIds.ContainerZeldaProdV2DriveSizingId,
            "wizard.header.primary_cta", "Commission Drive {driveModel} ({count} axes)", 65,
            [
                ("de-DE", "Antrieb {driveModel} in Betrieb nehmen ({count} Achsen)", TranslationStatus.Published, 99)
            ]);

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectGoSelectId, M5SeedIds.EnvGoSelectStageId, M5SeedIds.ContainerGoSelectStageCheckoutId,
            "checkout.bom.export_summary", "Export {count} drive items to BOM sheet.", 75,
            [
                ("de-DE", "{count} Antriebspositionen in Stückliste exportieren.", TranslationStatus.Approved, 96)
            ]);

        SeedStaticText(dbContext, ruleQaService, utcNow, M5SeedIds.ProjectServoId, M5SeedIds.EnvServoStageId, M5SeedIds.ContainerServoStageTuningId,
            "servo.pid.gain_hint", "Set proportional gain Kp ≤ 2.5 for {axis} axis.", 75,
            [
                ("de-DE", "Proportionalverstärkung Kp ≤ 2.5 für Achse {axis} einstellen.", TranslationStatus.AiDraft, 89)
            ]);

        SeedDevelopmentSvgs(dbContext, utcNow);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
