namespace ContentDesk.Host.Initialization;

public static class M5SeedIds
{
    public static readonly Guid DomainInAbbComId = Guid.Parse("10000000-0000-0000-0000-000000000001");

    public static readonly Guid RoleAdminId = Guid.Parse("20000000-0000-0000-0000-000000000001");
    public static readonly Guid RoleManagerId = Guid.Parse("20000000-0000-0000-0000-000000000002");
    public static readonly Guid RoleEditorId = Guid.Parse("20000000-0000-0000-0000-000000000003");
    public static readonly Guid RoleReviewerId = Guid.Parse("20000000-0000-0000-0000-000000000004");
    public static readonly Guid RoleDeveloperId = Guid.Parse("20000000-0000-0000-0000-000000000005");
    public static readonly Guid RoleViewerId = Guid.Parse("20000000-0000-0000-0000-000000000006");

    public static readonly Guid UserAswinId = Guid.Parse("30000000-0000-0000-0000-000000000001");
    public static readonly Guid UserFyodorId = Guid.Parse("30000000-0000-0000-0000-000000000002");
    public static readonly Guid UserJohnId = Guid.Parse("30000000-0000-0000-0000-000000000003");
    public static readonly Guid UserWilliamId = Guid.Parse("30000000-0000-0000-0000-000000000004");
    public static readonly Guid UserLinusId = Guid.Parse("30000000-0000-0000-0000-000000000005");

    public static readonly Guid ProjectZeldaId = Guid.Parse("40000000-0000-0000-0000-000000000001");
    public static readonly Guid ProjectGoSelectId = Guid.Parse("40000000-0000-0000-0000-000000000002");
    public static readonly Guid ProjectServoId = Guid.Parse("40000000-0000-0000-0000-000000000003");

    public static readonly Guid EnvZeldaDevId = Guid.Parse("50000000-0000-0000-0000-000000000001");
    public static readonly Guid EnvZeldaStageId = Guid.Parse("50000000-0000-0000-0000-000000000002");
    public static readonly Guid EnvZeldaProdV1Id = Guid.Parse("50000000-0000-0000-0000-000000000003");
    public static readonly Guid EnvZeldaProdV2Id = Guid.Parse("50000000-0000-0000-0000-000000000004");

    public static readonly Guid EnvGoSelectDevId = Guid.Parse("50000000-0000-0000-0000-000000000011");
    public static readonly Guid EnvGoSelectStageId = Guid.Parse("50000000-0000-0000-0000-000000000012");
    public static readonly Guid EnvGoSelectProdV3Id = Guid.Parse("50000000-0000-0000-0000-000000000013");
    public static readonly Guid EnvGoSelectProdV4Id = Guid.Parse("50000000-0000-0000-0000-000000000014");

    public static readonly Guid EnvServoDevId = Guid.Parse("50000000-0000-0000-0000-000000000021");
    public static readonly Guid EnvServoStageId = Guid.Parse("50000000-0000-0000-0000-000000000022");
    public static readonly Guid EnvServoProdV1Id = Guid.Parse("50000000-0000-0000-0000-000000000023");

    public static readonly Guid ContainerZeldaStageDashboardId = Guid.Parse("60000000-0000-0000-0000-000000000001");
    public static readonly Guid ContainerZeldaStageDriveSizingId = Guid.Parse("60000000-0000-0000-0000-000000000002");
    public static readonly Guid ContainerZeldaStageMotorWiringId = Guid.Parse("60000000-0000-0000-0000-000000000003");
    public static readonly Guid ContainerZeldaDevDashboardId = Guid.Parse("60000000-0000-0000-0000-000000000004");
    public static readonly Guid ContainerZeldaDevDriveSizingId = Guid.Parse("60000000-0000-0000-0000-000000000005");
    public static readonly Guid ContainerGoSelectStageCheckoutId = Guid.Parse("60000000-0000-0000-0000-000000000006");
    public static readonly Guid ContainerServoStageTuningId = Guid.Parse("60000000-0000-0000-0000-000000000007");
    public static readonly Guid ContainerZeldaProdV2DriveSizingId = Guid.Parse("60000000-0000-0000-0000-000000000008");
    public static readonly Guid ContainerZeldaProdV2MotorWiringId = Guid.Parse("60000000-0000-0000-0000-000000000009");

    public static Guid PermissionIdForIndex(int zeroBasedIndex) =>
        Guid.Parse($"21000000-0000-0000-0000-{zeroBasedIndex + 1:D12}");
}