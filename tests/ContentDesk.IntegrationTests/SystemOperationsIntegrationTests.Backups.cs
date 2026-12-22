namespace ContentDesk.IntegrationTests;

public sealed partial class SystemOperationsIntegrationTests
{
    [Fact]
    public async Task SqlBackups_Should_EnforceAdminOnly_CreateZstdBak_And_VerifyOnly()
    {
        var hostDir = Path.Combine(Path.GetTempPath(), $"cd-m8-bkp-{Guid.NewGuid():N}");
        Directory.CreateDirectory(hostDir);
        const string containerBackupDir = "/var/opt/mssql/backup";

        try
        {
            await using var factory = CreateM8Factory(hostDir, containerBackupDir);
            using var client = CreateHttpsClient(factory);

            var (adminToken, _, _) = await SignInAsync(client, "aswin.rajan@in.abb.com");
            var (devToken, _, _) = await SignInAsync(client, "john.doe@in.abb.com");
            var (reviewerToken, _, _) = await SignInAsync(client, "fyodor.dostoevsky@in.abb.com");

            var csb = new SqlConnectionStringBuilder(DatabaseConnectionString)
            {
                InitialCatalog = "ContentDeskDb"
            };
            await using (var setupConn = new SqlConnection(csb.ConnectionString))
            {
                await setupConn.OpenAsync();
                await using var mkdirCmd = new SqlCommand("EXEC master.dbo.xp_create_subdir N'/var/opt/mssql/backup';", setupConn);
                await mkdirCmd.ExecuteNonQueryAsync();
            }

            (await client.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/admin/backups", devToken))).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
            (await client.SendAsync(WithBearer(HttpMethod.Get, "/api/v1/admin/backups", reviewerToken))).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
            (await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/admin/backups/create", devToken, new { notes = "nope" }))).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

            var customFileName = $"ContentDeskDb_m8_{Guid.NewGuid():N}"[..30] + ".bak";
            var createRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/admin/backups/create", adminToken, new
            {
                fileName = customFileName,
                notes = "M8 automated ZSTD integration snapshot",
                compression = true
            }));
            createRes.StatusCode.ShouldBe(HttpStatusCode.Created);

            var createJson = JsonNode.Parse(await createRes.Content.ReadAsStringAsync())!;
            createJson["backup"]!["fileName"]!.GetValue<string>().ShouldBe(customFileName);
            createJson["backup"]!["compression"]!.GetValue<string>().ShouldBe("ZSTD (LEVEL=LOW)");
            createJson["backup"]!["sizeMb"]!.GetValue<double>().ShouldBeGreaterThan(0);

            await using (var scope = factory.Services.CreateAsyncScope())
            {
                var sysOpsDb = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();
                var record = await sysOpsDb.DatabaseBackupRecords.AsNoTracking()
                    .FirstOrDefaultAsync(r => r.FileName == customFileName);
                record.ShouldNotBeNull();
                record.CompressionAlgorithm.ShouldBe("ZSTD");
                record.SizeBytes.ShouldBeGreaterThan(0);

                var auditDb = scope.ServiceProvider.GetRequiredService<ActivityAuditDbContext>();
                var auditEntry = await auditDb.AuditLogEntries.IgnoreQueryFilters().AsNoTracking()
                    .OrderByDescending(a => a.SequenceNumber)
                    .FirstOrDefaultAsync(a => a.ActionType == "DATABASE_BACKUP_CREATED");
                auditEntry.ShouldNotBeNull();
                auditEntry.TargetKey.ShouldBe($"{containerBackupDir}/{customFileName}");
            }

            await using (var verifyConn = new SqlConnection(csb.ConnectionString))
            {
                await verifyConn.OpenAsync();
                await using var verifyCmd = new SqlCommand("RESTORE VERIFYONLY FROM DISK = @path;", verifyConn);
                verifyCmd.Parameters.Add(new SqlParameter("@path", System.Data.SqlDbType.NVarChar, 512)
                {
                    Value = $"{containerBackupDir}/{customFileName}"
                });
                await verifyCmd.ExecuteNonQueryAsync();
            }

            // Without a shared bind-mount, .bak is inside the SQL container only:
            // download returns descriptive 404 (SysOps.BackupFileMissing), while delete still cleans up metadata (204).
            var backupId = createJson["backup"]!["id"]!.GetValue<string>();
            var missingDownloadRes = await client.SendAsync(WithBearer(HttpMethod.Get, $"/api/v1/admin/backups/{backupId}/download", adminToken));
            missingDownloadRes.StatusCode.ShouldBe(HttpStatusCode.NotFound);
            var missingJson = JsonNode.Parse(await missingDownloadRes.Content.ReadAsStringAsync())!;
            missingJson["code"]!.GetValue<string>().ShouldBe("SysOps.BackupFileMissing");

            var deleteWithoutHostFileRes = await client.SendAsync(WithBearer(HttpMethod.Delete, $"/api/v1/admin/backups/{backupId}", adminToken));
            deleteWithoutHostFileRes.StatusCode.ShouldBe(HttpStatusCode.NoContent);

            await using (var scope = factory.Services.CreateAsyncScope())
            {
                var sysOpsDb = scope.ServiceProvider.GetRequiredService<SystemOperationsDbContext>();
                var deletedRecord = await sysOpsDb.DatabaseBackupRecords.AsNoTracking()
                    .FirstOrDefaultAsync(r => r.FileName == customFileName);
                deletedRecord.ShouldBeNull();
            }

            // When a shared bind-mount exposes the .bak on hostDir, download returns 200 OK and delete removes both file and row.
            var mountedRes = await client.SendAsync(WithBearer(HttpMethod.Post, "/api/v1/admin/backups/create", adminToken, new
            {
                fileName = $"ContentDeskDb_dl_{Guid.NewGuid():N}"[..29] + ".bak",
                notes = "M8 download/delete verification",
                compression = true
            }));
            mountedRes.StatusCode.ShouldBe(HttpStatusCode.Created);
            var mountedJson = JsonNode.Parse(await mountedRes.Content.ReadAsStringAsync())!;
            var mountedBackupId = mountedJson["backup"]!["id"]!.GetValue<string>();
            var mountedFileName = mountedJson["backup"]!["fileName"]!.GetValue<string>();
            var simulatedHostBakPath = Path.Combine(hostDir, mountedFileName);
            await File.WriteAllBytesAsync(simulatedHostBakPath, [1, 2, 3, 4]);

            var downloadOkRes = await client.SendAsync(WithBearer(HttpMethod.Get, $"/api/v1/admin/backups/{mountedBackupId}/download", adminToken));
            downloadOkRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            (await downloadOkRes.Content.ReadAsByteArrayAsync()).ShouldBe([1, 2, 3, 4]);

            var deleteWithHostFileRes = await client.SendAsync(WithBearer(HttpMethod.Delete, $"/api/v1/admin/backups/{mountedBackupId}", adminToken));
            deleteWithHostFileRes.StatusCode.ShouldBe(HttpStatusCode.NoContent);
            File.Exists(simulatedHostBakPath).ShouldBeFalse();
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