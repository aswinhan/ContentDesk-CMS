namespace ContentDesk.Host.Initialization;

internal static partial class M5WorkspaceSeeder
{
    public static async Task SeedDevelopmentAuditAsync(
        ActivityAuditDbContext auditDb,
        IActivityAuditPublicApi auditApi,
        CancellationToken cancellationToken)
    {
        if (await auditDb.AuditLogEntries.IgnoreQueryFilters().AnyAsync(cancellationToken))
        {
            return;
        }

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                M5SeedIds.UserAswinId, "aswin.rajan@in.abb.com", "Aswin Rajan", AuditActorType.Human,
                M5SeedIds.ProjectZeldaId, "Zelda", M5SeedIds.EnvZeldaProdV2Id, "prod-v2", null,
                "PROD_ALIAS_SWITCH", "alias.active_production", "prod-v1", "prod-v2",
                "seed-corr-101", "Release Q4 Drive Sizing Wizard v2.4"),
            cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                M5SeedIds.UserFyodorId, "fyodor.dostoevsky@in.abb.com", "Fyodor Dostoevsky", AuditActorType.Human,
                M5SeedIds.ProjectZeldaId, "Zelda", M5SeedIds.EnvZeldaStageId, "stage", null,
                "LQA_APPROVE", "wizard.torque.formula_hint [fr-FR]",
                "Calculer le flux rotorique λ = 2π · {inertia}.",
                "Calculer le flux rotorique λ = 2π · {inertia} ici.",
                "seed-corr-102", null),
            cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                M5SeedIds.UserJohnId, "john.doe@in.abb.com", "John Doe", AuditActorType.Human,
                M5SeedIds.ProjectGoSelectId, "GoSelect", M5SeedIds.EnvGoSelectDevId, "dev", null,
                "SVG_ASSET_UPLOAD", "diagrams.sizing.torque_curve [de-DE]",
                "en-US fallback", "sha256:94b2..c81f (14.2 KB)",
                "seed-corr-103", null),
            cancellationToken);
    }
}