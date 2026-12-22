namespace Modules.SystemOperations.Infrastructure.Services;

internal sealed partial class SqlBackupService
{
    [SuppressMessage(
        "Security",
        "CA2100:Review SQL queries for security vulnerabilities",
        Justification = "Database identifier is strictly validated against ^[A-Za-z0-9_.-]{1,128}$ by BackupPathValidator and backup path is passed as a typed SqlParameter.")]
    private async Task<long> ExecuteSqlBackupAsync(
        string connectionString,
        string validatedDatabaseName,
        string validatedSqlBackupPath,
        string validatedHostBackupPath,
        bool useCompression,
        CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);

        var sql = useCompression
            ? $"BACKUP DATABASE [{validatedDatabaseName}] TO DISK = @backupPath WITH FORMAT, INIT, COMPRESSION (ALGORITHM = ZSTD, LEVEL = LOW);"
            : $"BACKUP DATABASE [{validatedDatabaseName}] TO DISK = @backupPath WITH FORMAT, INIT, NO_COMPRESSION;";

        await using (var command = new SqlCommand(sql, connection))
        {
            command.CommandTimeout = Math.Max(30, storageOptions.Value.BackupCommandTimeoutSeconds);
            command.Parameters.Add(new SqlParameter("@backupPath", SqlDbType.NVarChar, 512)
            {
                Value = validatedSqlBackupPath
            });

            await command.ExecuteNonQueryAsync(cancellationToken);
        }

        if (File.Exists(validatedHostBackupPath))
        {
            return new FileInfo(validatedHostBackupPath).Length;
        }

        const string sizeQuery = """
            SELECT TOP (1)
                CAST(COALESCE(bs.compressed_backup_size, bs.backup_size, 0) AS BIGINT)
            FROM msdb.dbo.backupset AS bs
            INNER JOIN msdb.dbo.backupmediafamily AS bmf
                ON bs.media_set_id = bmf.media_set_id
            WHERE bs.database_name = @databaseName
              AND bmf.physical_device_name = @backupPath
            ORDER BY bs.backup_finish_date DESC;
            """;

        await using var sizeCommand = new SqlCommand(sizeQuery, connection);
        sizeCommand.Parameters.Add(new SqlParameter("@databaseName", SqlDbType.NVarChar, 128)
        {
            Value = validatedDatabaseName
        });
        sizeCommand.Parameters.Add(new SqlParameter("@backupPath", SqlDbType.NVarChar, 512)
        {
            Value = validatedSqlBackupPath
        });

        var scalar = await sizeCommand.ExecuteScalarAsync(cancellationToken);
        return scalar is long size ? size : scalar is int intSize ? intSize : 0L;
    }
}