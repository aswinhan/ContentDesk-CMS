using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Modules.ActivityAudit.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        private static readonly string[] AuditScopeColumns = ["ProjectId", "EnvironmentId", "OccurredAtUtc", "SequenceNumber"];
        private static readonly bool[] AuditScopeDescending = [false, false, true, true];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "audit");

            migrationBuilder.CreateTable(
                name: "AuditLogEntries",
                schema: "audit",
                columns: table => new
                {
                    SequenceNumber = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EventId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    OccurredAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    ActorUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ActorEmail = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false),
                    ActorName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    ActorType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ProjectName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    EnvironmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    EnvironmentName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    ContainerId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ActionType = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    TargetKey = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    CorrelationId = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    MandatoryReason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    BeforeAfterDiff = table.Column<string>(type: "json", nullable: false),
                    PreviousHash = table.Column<string>(type: "char(64)", fixedLength: true, maxLength: 64, nullable: false),
                    CurrentHash = table.Column<string>(type: "char(64)", fixedLength: true, maxLength: 64, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AuditLogEntries", x => x.SequenceNumber)
                        .Annotation("SqlServer:Clustered", true);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AuditLogEntries_EventId",
                schema: "audit",
                table: "AuditLogEntries",
                column: "EventId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AuditLogEntries_Scope_OccurredAt_Seq",
                schema: "audit",
                table: "AuditLogEntries",
                columns: AuditScopeColumns,
                descending: AuditScopeDescending);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AuditLogEntries",
                schema: "audit");
        }
    }
}
