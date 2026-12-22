namespace Modules.Common.Domain.Security;

public enum PermissionLockPolicy
{
    None = 0,
    AdminOnly = 1,
    AdminOrManagerOnly = 2
}

public sealed record PermissionMetadata(
    string Key,
    string Label,
    string CategoryGroup,
    PermissionLockPolicy LockPolicy,
    params string[] Aliases);

public static class PermissionKey
{
    // Frontend route/control permission keys (ui/src/core/auth/permissions.ts)
    public const string ProjectRead = "project.read";
    public const string ProjectCreate = "project.create";
    public const string ProjectDuplicate = "project.duplicate";
    public const string EnvRead = "env.read";
    public const string EnvClone = "env.clone";
    public const string EnvSwitchProd = "env.switch_prod";
    public const string EnvRollbackProd = "env.rollback_prod";
    public const string EnvHotfixProd = "env.hotfix_prod";
    public const string ContainerRead = "container.read";
    public const string ContainerManage = "container.manage";
    public const string StaticTextRead = "statictext.read";
    public const string StaticTextWrite = "statictext.write";
    public const string StaticTextDelete = "statictext.delete";
    public const string SvgRead = "svg.read";
    public const string SvgUpload = "svg.upload";
    public const string AiTranslateBatch = "ai.translate_batch";
    public const string LqaReview = "lqa.review";
    public const string LqaApprove = "lqa.approve";
    public const string GlossaryManage = "glossary.manage";
    public const string ExportDownload = "export.download";
    public const string ExcelImport = "Excel.Import";
    public const string DeliveryView = "Delivery.View";
    public const string AuditView = "Audit.View";
    public const string AdminAccess = "Admin.Access";
    public const string AdminRbac = "admin.rbac";
    public const string AdminBackup = "admin.backup";

    // Canonical 22 RBAC Matrix keys (ui/src/features/admin/rbacMatrixApi.ts)
    public const string MatrixContentViewKeys = "content.view_keys";
    public const string MatrixContentEditStaticText = "content.edit_statictext";
    public const string MatrixContentDeleteKeys = "content.delete_keys";
    public const string MatrixContentUploadSvg = "content.upload_svg";
    public const string MatrixContentExcelImport = "content.excel_import";
    public const string MatrixAiBatchTranslate = "ai.batch_translate";
    public const string MatrixAiGlossaryTm = "ai.glossary_tm";
    public const string MatrixAiCentralConfig = "ai.central_config";
    public const string MatrixLqaReviewApprove = "lqa.review_approve";
    public const string MatrixLqaEditRejected = "lqa.edit_rejected";
    public const string MatrixLqaManageContainers = "lqa.manage_containers";
    public const string MatrixLqaCloneEnvs = "lqa.clone_envs";
    public const string MatrixLqaProdSwitchHotfix = "lqa.prod_switch_hotfix";
    public const string MatrixLqaRollbackProd = "lqa.rollback_prod";
    public const string MatrixLqaExportBundles = "lqa.export_bundles";
    public const string MatrixLqaManageTokens = "lqa.manage_tokens";
    public const string MatrixLqaManageWebhooks = "lqa.manage_webhooks";
    public const string MatrixAuditViewTrail = "audit.view_trail";
    public const string MatrixAuditVerifySha256 = "audit.verify_sha256";
    public const string MatrixAdminMasterData = "admin.master_data";
    public const string MatrixAdminRbacManage = "admin.rbac_manage";
    public const string MatrixAdminSqlBackup = "admin.sql_backup";
}
