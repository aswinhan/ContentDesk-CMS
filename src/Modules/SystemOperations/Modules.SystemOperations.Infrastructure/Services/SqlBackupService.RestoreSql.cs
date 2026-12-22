namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService
{
    private async Task<Result<(string FileName, long SizeBytes)>> ResolveRestoreSourceAsync(
        Guid? backupId,
        string? sourceFileName,
        string? uploadedFileName,
        Stream? uploadedFileStream,
        long? uploadedFileLength,
        string hostDir,
        CancellationToken cancellationToken)
    {
        if (uploadedFileStream is not null && !string.IsNullOrWhiteSpace(uploadedFileName))
        {
            var fileResult = BackupPathValidator.ValidateFileName(uploadedFileName);
            if (fileResult.IsFailure)
            {
                return Result.Failure<(string, long)>(fileResult.Error);
            }

            if (uploadedFileLength is > 0 && uploadedFileLength.Value > storageOptions.Value.MaxRestoreUploadBytes)
            {
                return Result.Failure<(string, long)>(
                    Error.Validation("SysOps.RestoreFileTooLarge", "Uploaded .bak archive exceeds maximum allowed restore size."));
            }

            var uploadHostPath = BackupPathValidator.ResolveSafeHostPath(hostDir, fileResult.Value);
            if (uploadHostPath.IsFailure)
            {
                return Result.Failure<(string, long)>(uploadHostPath.Error);
            }

            Directory.CreateDirectory(hostDir);
            await using var targetStream = File.Create(uploadHostPath.Value);
            await uploadedFileStream.CopyToAsync(targetStream, cancellationToken);
            return Result.Success((fileResult.Value, targetStream.Length));
        }

        if (backupId.HasValue)
        {
            var existing = await dbContext.DatabaseBackupRecords
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.Id == backupId.Value, cancellationToken);

            if (existing is null)
            {
                return Result.Failure<(string, long)>(
                    Error.NotFound("SysOps.BackupNotFound", "Target backup record was not found."));
            }

            return Result.Success((existing.FileName, existing.SizeBytes));
        }

        if (!string.IsNullOrWhiteSpace(sourceFileName))
        {
            var fileResult = BackupPathValidator.ValidateFileName(sourceFileName);
            if (fileResult.IsFailure)
            {
                return Result.Failure<(string, long)>(fileResult.Error);
            }

            var existingByName = await dbContext.DatabaseBackupRecords
                .AsNoTracking()
                .Where(r => r.FileName == fileResult.Value && r.BackupType != BackupRecordType.Restore)
                .OrderByDescending(r => r.CreatedAtUtc)
                .FirstOrDefaultAsync(cancellationToken);

            return Result.Success((fileResult.Value, existingByName?.SizeBytes ?? 0));
        }

        return Result.Failure<(string, long)>(
            Error.Validation("SysOps.RestoreSourceRequired", "Select an existing server .bak snapshot or upload a .bak archive."));
    }

    [SuppressMessage(
        "Security",
        "CA2100:Review SQL queries for security vulnerabilities",
        Justification = "Database identifier is strictly validated against ^[A-Za-z0-9_.-]{1,128}$ by BackupPathValidator and backup path is passed as a typed SqlParameter.")]
    private async Task ExecuteSqlRestoreAsync(
        string connectionString,
        string validatedDatabaseName,
        string validatedSqlBackupPath,
        CancellationToken cancellationToken)
    {
        var masterCsb = new SqlConnectionStringBuilder(connectionString)
        {
            InitialCatalog = "master"
        };

        SqlConnection.ClearAllPools();

        await using var masterConnection = new SqlConnection(masterCsb.ConnectionString);
        await masterConnection.OpenAsync(cancellationToken);

        var switchedSingleUser = false;
        try
        {
            var singleUserSql = $"ALTER DATABASE [{validatedDatabaseName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;";
            await using (var singleUserCmd = new SqlCommand(singleUserSql, masterConnection))
            {
                singleUserCmd.CommandTimeout = Math.Max(30, storageOptions.Value.BackupCommandTimeoutSeconds);
                await singleUserCmd.ExecuteNonQueryAsync(cancellationToken);
                switchedSingleUser = true;
            }

            var restoreSql = $"RESTORE DATABASE [{validatedDatabaseName}] FROM DISK = @backupPath WITH REPLACE;";
            await using var restoreCmd = new SqlCommand(restoreSql, masterConnection);
            restoreCmd.CommandTimeout = Math.Max(60, storageOptions.Value.BackupCommandTimeoutSeconds);
            restoreCmd.Parameters.Add(new SqlParameter("@backupPath", SqlDbType.NVarChar, 512)
            {
                Value = validatedSqlBackupPath
            });
            await restoreCmd.ExecuteNonQueryAsync(cancellationToken);
        }
        finally
        {
            if (switchedSingleUser)
            {
                var multiUserSql = $"ALTER DATABASE [{validatedDatabaseName}] SET MULTI_USER;";
                await using var multiUserCmd = new SqlCommand(multiUserSql, masterConnection);
                multiUserCmd.CommandTimeout = 60;
                await multiUserCmd.ExecuteNonQueryAsync(CancellationToken.None);
            }

            SqlConnection.ClearAllPools();
        }
    }
}