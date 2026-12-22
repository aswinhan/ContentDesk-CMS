var builder = DistributedApplication.CreateBuilder(args);

var sqlPassword = builder.AddParameter("sql-password", secret: true);

var hostBackupDirectory = builder.Configuration["SysOps:BackupDirectory"];
if (string.IsNullOrWhiteSpace(hostBackupDirectory))
{
    hostBackupDirectory = Path.Combine(Path.GetTempPath(), "ContentDesk", "backups");
}

Directory.CreateDirectory(hostBackupDirectory);
const string sqlServerBackupDirectory = "/var/opt/mssql/backup";

var sqlServer = builder.AddSqlServer("sqlserver", password: sqlPassword)
    .WithImageRegistry("mcr.microsoft.com")
    .WithImage("mssql/server", "2025-latest")
    .WithDataVolume("contentdesk-sql-data")
    .WithBindMount(hostBackupDirectory, sqlServerBackupDirectory);

var contentDeskDb = sqlServer.AddDatabase("ContentDeskDb");

var redis = builder.AddRedis("redis")
    .WithRepl()
    .WithDataVolume("contentdesk-redis-data");

builder.AddDotnetProject("contentdesk-host", "../ContentDesk.Host/ContentDesk.Host.csproj")
    .WithReference(contentDeskDb)
    .WaitFor(contentDeskDb)
    .WithReference(redis)
    .WaitFor(redis)
    .WithEnvironment("SysOps__BackupDirectory", hostBackupDirectory)
    .WithEnvironment("SysOps__SqlServerBackupDirectory", sqlServerBackupDirectory);

builder.Build().Run();
