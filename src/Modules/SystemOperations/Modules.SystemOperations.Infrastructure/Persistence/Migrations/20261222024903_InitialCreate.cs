using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Modules.SystemOperations.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        private static readonly string[] BackgroundJobsIndexColumns = ["RequestedByUserId", "Status", "CreatedAtUtc"];
        private static readonly bool[] BackgroundJobsIndexDescending = [false, false, true];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "sysops");

            migrationBuilder.CreateTable(
                name: "BackgroundJobs",
                schema: "sysops",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    JobType = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    EnvironmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    ProgressPercent = table.Column<byte>(type: "tinyint", nullable: false),
                    StageLabel = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    PayloadSummary = table.Column<string>(type: "json", nullable: false),
                    ErrorDetails = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    RequestedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CompletedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BackgroundJobs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DatabaseBackupRecords",
                schema: "sysops",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BackupType = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    FileName = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: false),
                    FilePath = table.Column<string>(type: "nvarchar(512)", maxLength: 512, nullable: false),
                    SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    CompressionAlgorithm = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    InitiatedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    NotesOrReason = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    Status = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DatabaseBackupRecords", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DatabaseBackupSchedules",
                schema: "sysops",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    IsEnabled = table.Column<bool>(type: "bit", nullable: false),
                    Frequency = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    RunTimeLocal = table.Column<TimeOnly>(type: "time(0)", nullable: false),
                    TimeZoneId = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    DayOfWeek = table.Column<byte>(type: "tinyint", nullable: true),
                    RetentionCount = table.Column<int>(type: "int", nullable: false),
                    UseCompression = table.Column<bool>(type: "bit", nullable: false),
                    CompressionAlgorithm = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    BackupDirectory = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                    LastRunAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    NextRunAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DatabaseBackupSchedules", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DataProtectionKeys",
                schema: "sysops",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    FriendlyName = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Xml = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DataProtectionKeys", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BackgroundJobs_User_Status_Created",
                schema: "sysops",
                table: "BackgroundJobs",
                columns: BackgroundJobsIndexColumns,
                descending: BackgroundJobsIndexDescending);

            migrationBuilder.CreateIndex(
                name: "IX_DatabaseBackupRecords_CreatedAtUtc",
                schema: "sysops",
                table: "DatabaseBackupRecords",
                column: "CreatedAtUtc",
                descending: Array.Empty<bool>());
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BackgroundJobs",
                schema: "sysops");

            migrationBuilder.DropTable(
                name: "DatabaseBackupRecords",
                schema: "sysops");

            migrationBuilder.DropTable(
                name: "DatabaseBackupSchedules",
                schema: "sysops");

            migrationBuilder.DropTable(
                name: "DataProtectionKeys",
                schema: "sysops");
        }
    }
}
