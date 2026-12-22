namespace ContentDesk.UnitTests;

public sealed class RbacScopeAndPipelineTests
{
    [RequirePermission(PermissionKey.EnvClone)]
    private sealed record CloneEnvProbeCommand(Guid? ProjectId, Guid? EnvironmentId)
        : ICommand<string>, IScopedRequest;

    [RequirePermission(PermissionKey.LqaReview)]
    private sealed record LqaReviewProbeCommand(Guid? ProjectId, Guid? EnvironmentId)
        : ICommand<string>, IScopedRequest;

    [RequirePermission(PermissionKey.ContainerManage)]
    private sealed record CreateContainerProbeCommand(Guid? ProjectId, Guid? EnvironmentId)
        : ICommand<string>, IScopedRequest;

    private sealed class PassHandler<TCommand> : ICommandHandler<TCommand, string>
        where TCommand : ICommand<string>
    {
        public Task<Result<string>> Handle(TCommand command, CancellationToken cancellationToken) =>
            Task.FromResult(Result.Success("ok"));
    }

    [Fact]
    public async Task DeveloperRole_Should_CreateContainers_But_BeBlockedFromEnvCloneAndLqaReview()
    {
        var devPermissions = PermissionCatalog.ExpandPermissions(
        [
            PermissionKey.MatrixContentViewKeys,
            PermissionKey.MatrixContentEditStaticText,
            PermissionKey.MatrixContentUploadSvg,
            PermissionKey.MatrixContentExcelImport,
            PermissionKey.MatrixAiBatchTranslate,
            PermissionKey.MatrixAiGlossaryTm,
            PermissionKey.MatrixLqaManageContainers,
            PermissionKey.MatrixLqaExportBundles,
            PermissionKey.MatrixLqaManageTokens,
            PermissionKey.MatrixLqaManageWebhooks,
            PermissionKey.MatrixAuditViewTrail
        ]);

        var projectId = Guid.NewGuid();
        var allowedEnvId = Guid.NewGuid();
        var forbiddenEnvId = Guid.NewGuid();

        var currentUser = Substitute.For<ICurrentUserContext>();
        currentUser.IsAuthenticated.Returns(true);
        currentUser.IsAdmin.Returns(false);
        currentUser.HasPermission(Arg.Any<string>()).Returns(call => devPermissions.Contains(call.Arg<string>()));
        currentUser.HasScopeAccess(Arg.Any<Guid?>(), Arg.Any<Guid?>()).Returns(call =>
        {
            var pid = call.ArgAt<Guid?>(0);
            var eid = call.ArgAt<Guid?>(1);
            return (!pid.HasValue || pid == projectId) && (!eid.HasValue || eid == allowedEnvId);
        });

        var services = new ServiceCollection();
        services.AddSingleton(currentUser);
        services.AddSingleton(typeof(ILogger<>), typeof(NullLogger<>));
        services.AddCommonApplication();
        services.AddTransient<ICommandHandler<CloneEnvProbeCommand, string>, PassHandler<CloneEnvProbeCommand>>();
        services.AddTransient<ICommandHandler<LqaReviewProbeCommand, string>, PassHandler<LqaReviewProbeCommand>>();
        services.AddTransient<ICommandHandler<CreateContainerProbeCommand, string>, PassHandler<CreateContainerProbeCommand>>();

        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();
        var sender = scope.ServiceProvider.GetRequiredService<ISender>();

        (await sender.Send(new CreateContainerProbeCommand(projectId, allowedEnvId))).IsSuccess.ShouldBeTrue();
        (await sender.Send(new CreateContainerProbeCommand(projectId, forbiddenEnvId))).Error.Type.ShouldBe(ErrorType.Forbidden);
        (await sender.Send(new CloneEnvProbeCommand(projectId, allowedEnvId))).Error.Type.ShouldBe(ErrorType.Forbidden);
        (await sender.Send(new LqaReviewProbeCommand(projectId, allowedEnvId))).Error.Type.ShouldBe(ErrorType.Forbidden);
    }

    [Fact]
    public void ReviewerRole_Should_HaveLqaAndAudit_But_NoExcelOrDelivery()
    {
        var reviewerPermissions = PermissionCatalog.ExpandPermissions(
        [
            PermissionKey.MatrixContentViewKeys,
            PermissionKey.MatrixContentEditStaticText,
            PermissionKey.MatrixAiGlossaryTm,
            PermissionKey.MatrixLqaReviewApprove,
            PermissionKey.MatrixLqaEditRejected,
            PermissionKey.MatrixAuditViewTrail
        ]);

        reviewerPermissions.ShouldContain(PermissionKey.LqaReview);
        reviewerPermissions.ShouldContain(PermissionKey.LqaApprove);
        reviewerPermissions.ShouldContain(PermissionKey.AuditView);
        reviewerPermissions.ShouldNotContain(PermissionKey.ExcelImport);
        reviewerPermissions.ShouldNotContain(PermissionKey.DeliveryView);
        reviewerPermissions.ShouldNotContain(PermissionKey.EnvSwitchProd);
        reviewerPermissions.ShouldNotContain(PermissionKey.AdminAccess);
    }
}