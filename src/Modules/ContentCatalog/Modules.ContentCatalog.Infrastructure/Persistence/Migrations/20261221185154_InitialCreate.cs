using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Modules.ContentCatalog.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        private static readonly string[] ExcelBatchesContainerCreatedCols = ["ContainerId", "CreatedAtUtc"];
        private static readonly bool[] DescendingSecond = [false, true];
        private static readonly string[] ExcelConflictsBatchResCols = ["BatchId", "Resolution"];
        private static readonly string[] StaticTextKeysScopeCols = ["ProjectId", "EnvironmentId", "IsDeleted"];
        private static readonly string[] StaticTextKeysUniqueCols = ["ContainerId", "KeyIdentifier"];
        private static readonly string[] StaticTextRevisionsCols = ["StaticTextValueId", "Version"];
        private static readonly string[] StaticTextValuesCoveringCols = ["ProjectId", "EnvironmentId", "Status", "LocaleCode"];
        private static readonly string[] StaticTextValuesIncludeCols = ["StaticTextKeyId", "IsOutdated", "ConfidenceScore"];
        private static readonly string[] StaticTextValuesUniqueCols = ["StaticTextKeyId", "LocaleCode"];
        private static readonly string[] SvgKeysScopeCols = ["ProjectId", "EnvironmentId", "IsDeleted"];
        private static readonly string[] SvgKeysUniqueCols = ["ContainerId", "KeyIdentifier"];
        private static readonly string[] SvgVariantsUniqueCols = ["SvgImageKeyId", "LocaleCode"];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "catalog");

            migrationBuilder.CreateTable(
                name: "ExcelImportBatches",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EnvironmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ContainerId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    FileName = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false),
                    InsertedCount = table.Column<int>(type: "int", nullable: false),
                    SkippedCount = table.Column<int>(type: "int", nullable: false),
                    ConflictCount = table.Column<int>(type: "int", nullable: false),
                    DeletedCount = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    ImportedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ExcelImportBatches", x => x.Id);
                    table.CheckConstraint("CK_ExcelImportBatches_DeletedCountZero", "[DeletedCount] = 0");
                });

            migrationBuilder.CreateTable(
                name: "StaticTextKeys",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EnvironmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ContainerId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    KeyIdentifier = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false, collation: "SQL_Latin1_General_CP1_CI_AS"),
                    ContextNotes = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    MaxCharacterLimit = table.Column<int>(type: "int", nullable: true),
                    FormatMode = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    ProtectedTokens = table.Column<string>(type: "json", nullable: false),
                    SourceValueHash = table.Column<byte[]>(type: "binary(32)", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    DeletedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    DeletedBy = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StaticTextKeys", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SvgImageKeys",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EnvironmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ContainerId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    KeyIdentifier = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false, collation: "SQL_Latin1_General_CP1_CI_AS"),
                    Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    DeletedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    DeletedBy = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SvgImageKeys", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ExcelImportConflicts",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BatchId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    StaticTextKeyId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LocaleCode = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    ExistingDbValue = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UploadedExcelValue = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Resolution = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ExcelImportConflicts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ExcelImportConflicts_ExcelImportBatches_BatchId",
                        column: x => x.BatchId,
                        principalSchema: "catalog",
                        principalTable: "ExcelImportBatches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "StaticTextValues",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    StaticTextKeyId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EnvironmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LocaleCode = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    ValueText = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ValueHash = table.Column<byte[]>(type: "binary(32)", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    ConfidenceScore = table.Column<byte>(type: "tinyint", nullable: true),
                    RuleQaFlags = table.Column<string>(type: "json", nullable: false),
                    IsOutdated = table.Column<bool>(type: "bit", nullable: false),
                    Version = table.Column<int>(type: "int", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    UpdatedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    DeletedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    DeletedBy = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StaticTextValues", x => x.Id);
                    table.ForeignKey(
                        name: "FK_StaticTextValues_StaticTextKeys_StaticTextKeyId",
                        column: x => x.StaticTextKeyId,
                        principalSchema: "catalog",
                        principalTable: "StaticTextKeys",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SvgImageVariants",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SvgImageKeyId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EnvironmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LocaleCode = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    SanitizedSvgXml = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Sha256Checksum = table.Column<string>(type: "char(64)", nullable: false),
                    ByteSize = table.Column<int>(type: "int", nullable: false),
                    OriginalFileName = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false),
                    UploadedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UploadedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    DeletedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    DeletedBy = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SvgImageVariants", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SvgImageVariants_SvgImageKeys_SvgImageKeyId",
                        column: x => x.SvgImageKeyId,
                        principalSchema: "catalog",
                        principalTable: "SvgImageKeys",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "StaticTextValueRevisions",
                schema: "catalog",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    StaticTextValueId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Version = table.Column<int>(type: "int", nullable: false),
                    ValueText = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    ChangedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ChangedByActorType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    ChangeReason = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StaticTextValueRevisions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_StaticTextValueRevisions_StaticTextValues_StaticTextValueId",
                        column: x => x.StaticTextValueId,
                        principalSchema: "catalog",
                        principalTable: "StaticTextValues",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ExcelImportBatches_Container_CreatedDesc",
                schema: "catalog",
                table: "ExcelImportBatches",
                columns: ExcelBatchesContainerCreatedCols,
                descending: DescendingSecond);

            migrationBuilder.CreateIndex(
                name: "IX_ExcelImportConflicts_Batch_Resolution",
                schema: "catalog",
                table: "ExcelImportConflicts",
                columns: ExcelConflictsBatchResCols);

            migrationBuilder.CreateIndex(
                name: "IX_StaticTextKeys_Project_Environment_IsDeleted",
                schema: "catalog",
                table: "StaticTextKeys",
                columns: StaticTextKeysScopeCols);

            migrationBuilder.CreateIndex(
                name: "UX_StaticTextKeys_Container_KeyIdentifier_Active",
                schema: "catalog",
                table: "StaticTextKeys",
                columns: StaticTextKeysUniqueCols,
                unique: true,
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_StaticTextValueRevisions_Value_VersionDesc",
                schema: "catalog",
                table: "StaticTextValueRevisions",
                columns: StaticTextRevisionsCols,
                descending: DescendingSecond);

            migrationBuilder.CreateIndex(
                name: "IX_StaticTextValues_Scope_Status_Locale_Covering",
                schema: "catalog",
                table: "StaticTextValues",
                columns: StaticTextValuesCoveringCols,
                filter: "[IsDeleted] = 0")
                .Annotation("SqlServer:Include", StaticTextValuesIncludeCols);

            migrationBuilder.CreateIndex(
                name: "UX_StaticTextValues_Key_Locale_Active",
                schema: "catalog",
                table: "StaticTextValues",
                columns: StaticTextValuesUniqueCols,
                unique: true,
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_SvgImageKeys_Project_Environment_IsDeleted",
                schema: "catalog",
                table: "SvgImageKeys",
                columns: SvgKeysScopeCols);

            migrationBuilder.CreateIndex(
                name: "UX_SvgImageKeys_Container_KeyIdentifier_Active",
                schema: "catalog",
                table: "SvgImageKeys",
                columns: SvgKeysUniqueCols,
                unique: true,
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "UX_SvgImageVariants_Key_Locale_Active",
                schema: "catalog",
                table: "SvgImageVariants",
                columns: SvgVariantsUniqueCols,
                unique: true,
                filter: "[IsDeleted] = 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ExcelImportConflicts",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "StaticTextValueRevisions",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "SvgImageVariants",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "ExcelImportBatches",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "StaticTextValues",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "SvgImageKeys",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "StaticTextKeys",
                schema: "catalog");
        }
    }
}
