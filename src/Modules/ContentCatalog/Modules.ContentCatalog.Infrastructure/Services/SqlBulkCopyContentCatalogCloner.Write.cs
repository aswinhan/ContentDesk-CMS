namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class SqlBulkCopyContentCatalogCloner
{
    private async Task WriteTablesInTransactionAsync(
        DataTable keysTable,
        DataTable valuesTable,
        DataTable revisionsTable,
        DataTable svgKeysTable,
        DataTable svgVariantsTable,
        CancellationToken cancellationToken)
    {
        var sqlConnection = (SqlConnection)dbContext.Database.GetDbConnection();
        var shouldClose = sqlConnection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await sqlConnection.OpenAsync(cancellationToken);
        }

        try
        {
            await using var transaction = (SqlTransaction)await sqlConnection.BeginTransactionAsync(cancellationToken);
            await BulkWriteAsync(sqlConnection, transaction, "[catalog].[StaticTextKeys]", keysTable, cancellationToken);
            await BulkWriteAsync(sqlConnection, transaction, "[catalog].[StaticTextValues]", valuesTable, cancellationToken);
            await BulkWriteAsync(sqlConnection, transaction, "[catalog].[StaticTextValueRevisions]", revisionsTable, cancellationToken);
            await BulkWriteAsync(sqlConnection, transaction, "[catalog].[SvgImageKeys]", svgKeysTable, cancellationToken);
            await BulkWriteAsync(sqlConnection, transaction, "[catalog].[SvgImageVariants]", svgVariantsTable, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        finally
        {
            if (shouldClose)
            {
                await sqlConnection.CloseAsync();
            }
        }
    }

    private static async Task BulkWriteAsync(
        SqlConnection connection,
        SqlTransaction transaction,
        string destinationTableName,
        DataTable table,
        CancellationToken cancellationToken)
    {
        if (table.Rows.Count == 0)
        {
            return;
        }

        using var bulkCopy = new SqlBulkCopy(connection, SqlBulkCopyOptions.Default, transaction)
        {
            DestinationTableName = destinationTableName,
            BatchSize = 2000,
            BulkCopyTimeout = 120
        };

        foreach (DataColumn column in table.Columns)
        {
            bulkCopy.ColumnMappings.Add(column.ColumnName, column.ColumnName);
        }

        await bulkCopy.WriteToServerAsync(table, cancellationToken);
    }
}
