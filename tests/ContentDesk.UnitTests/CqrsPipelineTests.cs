namespace ContentDesk.UnitTests;

public sealed class CqrsPipelineTests
{
    [RequirePermission("project.create")]
    private sealed record TestCommand(string Name, Guid? ProjectId, Guid? EnvironmentId)
        : ICommand<string>, IScopedRequest;

    private sealed class TestCommandValidator : AbstractValidator<TestCommand>
    {
        public TestCommandValidator()
        {
            RuleFor(command => command.Name).NotEmpty().WithMessage("Name is required.");
        }
    }

    private sealed class TestCommandHandler(List<string> trace)
        : ICommandHandler<TestCommand, string>
    {
        public Task<Result<string>> Handle(TestCommand command, CancellationToken cancellationToken)
        {
            trace.Add("Handler");
            return Task.FromResult(Result.Success($"Created:{command.Name}"));
        }
    }

    private sealed class TracingBehavior<TRequest, TResponse>(
        string name,
        List<string> trace,
        IPipelineBehavior<TRequest, TResponse> inner)
        : IPipelineBehavior<TRequest, TResponse>
        where TRequest : IRequest<TResponse>
    {
        public Task<Result<TResponse>> Handle(
            TRequest request,
            RequestHandlerDelegate<TResponse> next,
            CancellationToken cancellationToken)
        {
            trace.Add(name);
            return inner.Handle(request, next, cancellationToken);
        }
    }

    private static ServiceProvider BuildProvider(
        ICurrentUserContext currentUser,
        List<string> trace)
    {
        var services = new ServiceCollection();
        services.AddSingleton(currentUser);
        services.AddSingleton(trace);
        services.AddSingleton(typeof(ILogger<>), typeof(NullLogger<>));
        services.AddCommonApplication();
        services.AddTransient<IValidator<TestCommand>, TestCommandValidator>();
        services.AddTransient<ICommandHandler<TestCommand, string>, TestCommandHandler>();
        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task Pipeline_Should_ExecuteInExactOrder_WhenAuthorizedAndValid()
    {
        var trace = new List<string>();
        var currentUser = Substitute.For<ICurrentUserContext>();
        currentUser.IsAuthenticated.Returns(true);
        currentUser.CorrelationId.Returns("corr-123");
        currentUser.HasPermission("project.create").Returns(true);
        currentUser.HasScopeAccess(Arg.Any<Guid?>(), Arg.Any<Guid?>()).Returns(true);

        var services = new ServiceCollection();
        services.AddSingleton(currentUser);
        services.AddSingleton(trace);
        services.AddSingleton(typeof(ILogger<>), typeof(NullLogger<>));
        services.AddCommonApplication();
        services.AddTransient<IValidator<TestCommand>, TestCommandValidator>();
        services.AddTransient<ICommandHandler<TestCommand, string>, TestCommandHandler>();

        await using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();

        var behaviors = scope.ServiceProvider
            .GetServices<IPipelineBehavior<TestCommand, string>>()
            .Select(behavior => behavior.GetType().GetGenericTypeDefinition().Name)
            .ToArray();

        behaviors.ShouldBe([
            "LoggingAndTimingBehavior`2",
            "ScopeAuthorizationBehavior`2",
            "ValidationBehavior`2"
        ]);

        var sender = scope.ServiceProvider.GetRequiredService<ISender>();
        var result = await sender.Send(new TestCommand("Alpha", Guid.NewGuid(), null));

        result.IsSuccess.ShouldBeTrue();
        result.Value.ShouldBe("Created:Alpha");
        trace.ShouldBe(["Handler"]);
    }

    [Fact]
    public async Task Pipeline_Should_ShortCircuitWithValidationError_WithoutThrowingOrInvokingHandler()
    {
        var trace = new List<string>();
        var currentUser = Substitute.For<ICurrentUserContext>();
        currentUser.IsAuthenticated.Returns(true);
        currentUser.HasPermission("project.create").Returns(true);
        currentUser.HasScopeAccess(Arg.Any<Guid?>(), Arg.Any<Guid?>()).Returns(true);

        await using var provider = BuildProvider(currentUser, trace);
        using var scope = provider.CreateScope();
        var sender = scope.ServiceProvider.GetRequiredService<ISender>();

        var result = await sender.Send(new TestCommand(string.Empty, Guid.NewGuid(), null));

        result.IsFailure.ShouldBeTrue();
        result.Error.Type.ShouldBe(ErrorType.Validation);
        result.Error.ValidationErrors.ShouldNotBeNull();
        result.Error.ValidationErrors.ShouldContainKey("Name");
        trace.ShouldBeEmpty();
    }

    [Fact]
    public async Task Pipeline_Should_ShortCircuitWithForbidden_WhenPermissionMissing()
    {
        var trace = new List<string>();
        var currentUser = Substitute.For<ICurrentUserContext>();
        currentUser.IsAuthenticated.Returns(true);
        currentUser.HasPermission("project.create").Returns(false);

        await using var provider = BuildProvider(currentUser, trace);
        using var scope = provider.CreateScope();
        var sender = scope.ServiceProvider.GetRequiredService<ISender>();

        var result = await sender.Send(new TestCommand(string.Empty, Guid.NewGuid(), null));

        result.IsFailure.ShouldBeTrue();
        result.Error.Type.ShouldBe(ErrorType.Forbidden);
        trace.ShouldBeEmpty();
    }
}
