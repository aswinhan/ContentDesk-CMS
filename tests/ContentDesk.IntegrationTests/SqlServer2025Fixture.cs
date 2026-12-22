namespace ContentDesk.IntegrationTests;

[CollectionDefinition(Name)]
[SuppressMessage(
    "Naming",
    "CA1711:Identifiers should not have incorrect suffix",
    Justification = "xUnit collection definition naming convention.")]
public sealed class SqlServer2025Collection : ICollectionFixture<SqlServer2025Fixture>
{
    public const string Name = "SqlServer2025";
}

public sealed class SqlServer2025Fixture : IAsyncLifetime
{
    private readonly MsSqlContainer _container = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2025-latest")
        .Build();

    public string ConnectionString => _container.GetConnectionString();

    public Task InitializeAsync() => _container.StartAsync();

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();
}
