using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Modules.LocalizationAi.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        private static readonly string[] GlossaryGlobalCols = ["TermText", "RuleType"];
        private static readonly string[] GlossaryProjectCols = ["ProjectId", "TermText", "RuleType"];
        private static readonly string[] LqaDecisionsCols = ["StaticTextValueId", "CreatedAtUtc"];
        private static readonly bool[] DescendingSecond = [false, true];
        private static readonly string[] TmLookupCols = ["SourceLocale", "TargetLocale", "SourceTextHash", "ProjectId"];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "ai");

            migrationBuilder.CreateTable(
                name: "AiProviderConfigurations",
                schema: "ai",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProviderName = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ModelDeploymentName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    EndpointUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    EncryptedApiKey = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    MaskedApiKeyPreview = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    Temperature = table.Column<decimal>(type: "decimal(3,2)", nullable: false),
                    DefaultFormality = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    EnforceSymbolLock = table.Column<bool>(type: "bit", nullable: false),
                    EnforceHumanLqaGate = table.Column<bool>(type: "bit", nullable: false),
                    ConnectionStatus = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    LastLatencyMs = table.Column<int>(type: "int", nullable: false),
                    LastTestedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true),
                    UpdatedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AiProviderConfigurations", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "GlossaryTerms",
                schema: "ai",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ScopeType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    TermText = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    RuleType = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    ApprovedTranslations = table.Column<string>(type: "json", nullable: false),
                    ForbiddenReplacement = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                    Domain = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    UsageCount = table.Column<int>(type: "int", nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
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
                    table.PrimaryKey("PK_GlossaryTerms", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "LqaReviewDecisions",
                schema: "ai",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EnvironmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    StaticTextValueId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ReviewerUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Decision = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    AiConfidenceScoreSnapshot = table.Column<byte>(type: "tinyint", nullable: true),
                    RuleQaSnapshot = table.Column<string>(type: "json", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LqaReviewDecisions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "TranslationMemoryEntries",
                schema: "ai",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ScopeType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    SourceLocale = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    TargetLocale = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                    SourceTextHash = table.Column<byte[]>(type: "binary(32)", nullable: false),
                    SourceText = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ApprovedTargetText = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UsageCount = table.Column<int>(type: "int", nullable: false),
                    ApprovedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ApprovedByName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    ApprovedAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TranslationMemoryEntries", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "UX_GlossaryTerms_Global_Term_Rule",
                schema: "ai",
                table: "GlossaryTerms",
                columns: GlossaryGlobalCols,
                unique: true,
                filter: "[ProjectId] IS NULL AND [IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "UX_GlossaryTerms_Project_Term_Rule",
                schema: "ai",
                table: "GlossaryTerms",
                columns: GlossaryProjectCols,
                unique: true,
                filter: "[ProjectId] IS NOT NULL AND [IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_LqaReviewDecisions_Value_CreatedDesc",
                schema: "ai",
                table: "LqaReviewDecisions",
                columns: LqaDecisionsCols,
                descending: DescendingSecond);

            migrationBuilder.CreateIndex(
                name: "IX_TranslationMemory_Lookup",
                schema: "ai",
                table: "TranslationMemoryEntries",
                columns: TmLookupCols);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AiProviderConfigurations",
                schema: "ai");

            migrationBuilder.DropTable(
                name: "GlossaryTerms",
                schema: "ai");

            migrationBuilder.DropTable(
                name: "LqaReviewDecisions",
                schema: "ai");

            migrationBuilder.DropTable(
                name: "TranslationMemoryEntries",
                schema: "ai");
        }
    }
}
