namespace ContentDesk.IntegrationTests;

public sealed partial class SystemOperationsIntegrationTests
{
    [Fact]
    public async Task SqlBackups_Should_EnforceAppLockExclusivity_And_ValidateRestoreGuards()
    {
        var hostDir = Path.Combine(Path.GetTempPath(), $"cd-m8-lock-{Guid.NewGuid():N}");
        Directory.CreateDirectory(hostDir);
        const string containerBackupDir = "/var/opt/mssql/backup";

        try
        {
            await using var factory = CreateM8Factory(hostDir, containerBackupDir);
            using var client = CreateHttpsClient(factory);

            var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
            var csb = new SqlConnectionStringBuilder(DatabaseConnectionString)
            {
                InitialCatalog = "ContentDeskDb"
            };

            var schedRes = await client.SendAsync(WithBearer(HttpMethod.Put, "/api/v1/admin/backups/schedule", adminToken, new
            {
                enabled = true,
                frequency = "Weekly",
                runTimeIst = "03:00 AM",
                dayOfWeek = "Sunday",
                retentionCount = 4,
                autoCompression = true
            }));
            schedRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            var schedJson = JsonNode.Parse(await schedRes.Content.ReadAsStringAsync())!;
            schedJson["schedule"]!["nextRunAtUtc"].ShouldNotBeNull();

            await using (var lockConn1 = new SqlConnection(csb.ConnectionString))
            await using (var lockConn2 = new SqlConnection(csb.ConnectionString))
            {
                await lockConn1.OpenAsync();
                await lockConn2.OpenAsync();

                await using var acquire1 = new SqlCommand(
                    "DECLARE @r INT; EXEC @r = sp_getapplock @Resource = N'ContentDesk_BackupScheduler', @LockMode = N'Exclusive', @LockOwner = N'Session', @LockTimeout = 0; SELECT @r;",
                    lockConn1);
                ((int)(await acquire1.ExecuteScalarAsync())!).ShouldBeGreaterThanOrEqualTo(0);

                await using var acquire2 = new SqlCommand(
                    "DECLARE @r INT; EXEC @r = sp_getapplock @Resource = N'ContentDesk_BackupScheduler', @LockMode = N'Exclusive', @LockOwner = N'Session', @LockTimeout = 0; SELECT @r;",
                    lockConn2);
                ((int)(await acquire2.ExecuteScalarAsync())!).ShouldBeLessThan(0);

                var conflictRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/admin/backups/run-scheduled", adminToken));
                conflictRes.StatusCode.ShouldBe(HttpStatusCode.Conflict);
            }

            var noReasonRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/admin/backups/restore", adminToken, new
            {
                sourceFileName = "ContentDeskDb_valid.bak",
                mandatoryReason = "   ",
                confirmText = "RESTORE"
            }));
            noReasonRes.StatusCode.ShouldBe(HttpStatusCode.BadRequest);

            var traversalRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/admin/backups/restore", adminToken, new
            {
                sourceFileName = "../bad.bak",
                mandatoryReason = "Emergency restore",
                confirmText = "RESTORE"
            }));
            traversalRes.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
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