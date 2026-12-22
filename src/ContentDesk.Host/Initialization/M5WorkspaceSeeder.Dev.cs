namespace ContentDesk.Host.Initialization;

internal static partial class M5WorkspaceSeeder
{
    public static async Task SeedDevelopmentWorkspaceAsync(
        WorkspaceDbContext dbContext,
        CancellationToken cancellationToken)
    {
        if (await dbContext.Projects.IgnoreQueryFilters().AnyAsync(cancellationToken))
        {
            return;
        }

        var zelda = Project.Create(M5SeedIds.ProjectZeldaId, "Zelda", "Industrial drive configuration & HMI UI", 12);
        zelda.SetActiveProductionEnvironment(M5SeedIds.EnvZeldaProdV2Id);

        var goSelect = Project.Create(M5SeedIds.ProjectGoSelectId, "GoSelect", "Product sizing & selection web platform", 14);
        goSelect.SetActiveProductionEnvironment(M5SeedIds.EnvGoSelectProdV4Id);

        var servo = Project.Create(M5SeedIds.ProjectServoId, "Servo", "Servo motion control catalog & diagrams", 8);
        servo.SetActiveProductionEnvironment(M5SeedIds.EnvServoProdV1Id);

        dbContext.Projects.AddRange(zelda, goSelect, servo);

        var envs = new[]
        {
            ProjectEnvironment.Create(M5SeedIds.EnvZeldaDevId, zelda.Id, "dev", EnvironmentKind.Dev, null, "Base"),
            ProjectEnvironment.Create(M5SeedIds.EnvZeldaStageId, zelda.Id, "stage", EnvironmentKind.Stage, M5SeedIds.EnvZeldaDevId, "Cloned from dev"),
            ProjectEnvironment.Create(M5SeedIds.EnvZeldaProdV1Id, zelda.Id, "prod-v1", EnvironmentKind.ProductionVersion, M5SeedIds.EnvZeldaStageId, "Previous Prod"),
            ProjectEnvironment.Create(M5SeedIds.EnvZeldaProdV2Id, zelda.Id, "prod-v2", EnvironmentKind.ProductionVersion, M5SeedIds.EnvZeldaStageId, "Cloned from stage"),

            ProjectEnvironment.Create(M5SeedIds.EnvGoSelectDevId, goSelect.Id, "dev", EnvironmentKind.Dev, null, "Base"),
            ProjectEnvironment.Create(M5SeedIds.EnvGoSelectStageId, goSelect.Id, "stage", EnvironmentKind.Stage, M5SeedIds.EnvGoSelectDevId, "Cloned from dev"),
            ProjectEnvironment.Create(M5SeedIds.EnvGoSelectProdV3Id, goSelect.Id, "prod-v3", EnvironmentKind.ProductionVersion, M5SeedIds.EnvGoSelectStageId, "Previous Prod"),
            ProjectEnvironment.Create(M5SeedIds.EnvGoSelectProdV4Id, goSelect.Id, "prod-v4", EnvironmentKind.ProductionVersion, M5SeedIds.EnvGoSelectStageId, "Cloned from stage"),

            ProjectEnvironment.Create(M5SeedIds.EnvServoDevId, servo.Id, "dev", EnvironmentKind.Dev, null, "Base"),
            ProjectEnvironment.Create(M5SeedIds.EnvServoStageId, servo.Id, "stage", EnvironmentKind.Stage, M5SeedIds.EnvServoDevId, "Cloned from dev"),
            ProjectEnvironment.Create(M5SeedIds.EnvServoProdV1Id, servo.Id, "prod-v1", EnvironmentKind.ProductionVersion, M5SeedIds.EnvServoStageId, "Cloned from stage")
        };

        dbContext.ProjectEnvironments.AddRange(envs);

        var containers = new[]
        {
            Container.Create(M5SeedIds.ContainerZeldaStageDashboardId, zelda.Id, M5SeedIds.EnvZeldaStageId, "dashboard-ui", "Core navigation, status badges & telemetry labels"),
            Container.Create(M5SeedIds.ContainerZeldaStageDriveSizingId, zelda.Id, M5SeedIds.EnvZeldaStageId, "drive-sizing-wizard", "Torque, inertia & λ / π formula inputs for thermal derating"),
            Container.Create(M5SeedIds.ContainerZeldaStageMotorWiringId, zelda.Id, M5SeedIds.EnvZeldaStageId, "motor-wiring-diagrams", "Three-phase SVG schematics & terminal labels"),
            Container.Create(M5SeedIds.ContainerZeldaDevDashboardId, zelda.Id, M5SeedIds.EnvZeldaDevId, "dashboard-ui", "Core navigation, status badges & telemetry labels"),
            Container.Create(M5SeedIds.ContainerZeldaDevDriveSizingId, zelda.Id, M5SeedIds.EnvZeldaDevId, "drive-sizing-wizard", "Torque, inertia & λ / π formula inputs for thermal derating"),
            Container.Create(M5SeedIds.ContainerGoSelectStageCheckoutId, goSelect.Id, M5SeedIds.EnvGoSelectStageId, "checkout-and-quotes", "BOM export, RFQ & regional currency rules"),
            Container.Create(M5SeedIds.ContainerServoStageTuningId, servo.Id, M5SeedIds.EnvServoStageId, "servo-tuning", "Servo motion control tuning & PID hints"),
            Container.Create(M5SeedIds.ContainerZeldaProdV2DriveSizingId, zelda.Id, M5SeedIds.EnvZeldaProdV2Id, "drive-sizing-wizard", "Torque, inertia & λ / π formula inputs for thermal derating"),
            Container.Create(M5SeedIds.ContainerZeldaProdV2MotorWiringId, zelda.Id, M5SeedIds.EnvZeldaProdV2Id, "motor-wiring-diagrams", "Three-phase SVG schematics & terminal labels")
        };

        dbContext.Containers.AddRange(containers);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}