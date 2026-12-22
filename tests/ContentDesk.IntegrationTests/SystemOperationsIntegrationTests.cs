namespace ContentDesk.IntegrationTests;

[Collection(SqlServer2025Collection.Name)]
public sealed partial class SystemOperationsIntegrationTests(SqlServer2025Fixture databaseFixture)
    : IntegrationTestBase(databaseFixture)
{
    private WebApplicationFactory<Program> CreateM8Factory(
        string hostBackupDir,
        string sqlBackupDir = "/var/opt/mssql/backup",
        Dictionary<string, string?>? extraOverrides = null)
    {
        var csb = new SqlConnectionStringBuilder(DatabaseConnectionString)
        {
            InitialCatalog = "ContentDeskDb"
        };

        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                var settings = new Dictionary<string, string?>
                {
                    ["ConnectionStrings:ContentDeskDb"] = csb.ConnectionString,
                    ["Jwt:SigningKey"] = "IntegrationTestSigningKey_AtLeast32CharactersLong_2026!",
                    ["DevSeed:DefaultPassword"] = DevSeedPassword,
                    ["SysOps:BackupDirectory"] = hostBackupDir,
                    ["SysOps:SqlServerBackupDirectory"] = sqlBackupDir
                };

                if (extraOverrides is not null)
                {
                    foreach (var pair in extraOverrides)
                    {
                        settings[pair.Key] = pair.Value;
                    }
                }

                config.AddInMemoryCollection(settings);
            });
        });
    }

    [Fact]
    public async Task SevenSchemasAndDataProtectionKeyRing_Should_PersistAcrossFreshServiceProviders()
    {
        var hostDir = Path.Combine(Path.GetTempPath(), $"cd-m8-dp-{Guid.NewGuid():N}");
        Directory.CreateDirectory(hostDir);
        try
        {
            await using var factory = CreateM8Factory(hostDir);
            using var client = CreateHttpsClient(factory);
            var healthRes = await client.GetAsync("/health/ready");
            healthRes.StatusCode.ShouldBe(HttpStatusCode.OK);

            await using (var scope = factory.Services.CreateAsyncScope())
            {
                var sysOpsDb = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();
                var conn = sysOpsDb.Database.GetDbConnection();
                if (conn.State != System.Data.ConnectionState.Open)
                {
                    await conn.OpenAsync();
                }

                var expectedTables = new[]
                {
                    ("identity", "__EFMigrationsHistory_IdentityAccess"),
                    ("workspace", "__EFMigrationsHistory_Workspace"),
                    ("catalog", "__EFMigrationsHistory_ContentCatalog"),
                    ("ai", "__EFMigrationsHistory_LocalizationAi"),
                    ("delivery", "__EFMigrationsHistory_Delivery"),
                    ("audit", "__EFMigrationsHistory_ActivityAudit"),
                    ("sysops", "__EFMigrationsHistory_SystemOperations")
                };

                foreach (var (schema, table) in expectedTables)
                {
                    await using var cmd = conn.CreateCommand();
                    cmd.CommandText = "SELECT OBJECT_ID(@fullName)";
                    var param = cmd.CreateParameter();
                    param.ParameterName = "@fullName";
                    param.Value = $"[{schema}].[{table}]";
                    cmd.Parameters.Add(param);

                    var objId = await cmd.ExecuteScalarAsync();
                    objId.ShouldNotBeNull($"Migration history [{schema}].[{table}] should exist.");
                    objId.ShouldNotBe(DBNull.Value);
                }
            }

            const string secretPlaintext = "sk-abb-m8-test-secret-payload-2026";
            string protectedPayload;
            using (var scope = factory.Services.CreateScope())
            {
                var dpProvider = scope.ServiceProvider.GetRequiredService<IDataProtectionProvider>();
                var protector = dpProvider.CreateProtector("M8.IntegrationTest.Purpose");
                protectedPayload = protector.Protect(secretPlaintext);
            }

            await using (var scope = factory.Services.CreateAsyncScope())
            {
                var sysOpsDb = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();
                (await sysOpsDb.DataProtectionKeys.AsNoTracking().CountAsync()).ShouldBeGreaterThan(0);
            }

            var csb = new SqlConnectionStringBuilder(DatabaseConnectionString)
            {
                InitialCatalog = "ContentDeskDb"
            };
            var services = new ServiceCollection();
            services.AddDbContext<SystemOperationsDbContext>(options => options.UseSqlServer(csb.ConnectionString));
            services.AddDataProtection()
                .SetApplicationName("ContentDeskCms")
                .PersistKeysToDbContext<SystemOperationsDbContext>();

            await using var freshProvider = services.BuildServiceProvider();
            var freshProtector = freshProvider.GetRequiredService<IDataProtectionProvider>()
                .CreateProtector("M8.IntegrationTest.Purpose");
            freshProtector.Unprotect(protectedPayload).ShouldBe(secretPlaintext);
        }
        finally
        {
            if (Directory.Exists(hostDir))
            {
                Directory.Delete(hostDir, recursive: true);
            }
        }
    }
}