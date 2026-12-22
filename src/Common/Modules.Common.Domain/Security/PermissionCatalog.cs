namespace Modules.Common.Domain.Security;

public static class PermissionCatalog
{
    public static readonly IReadOnlyList<PermissionMetadata> MatrixPermissions =
    [
        new(PermissionKey.MatrixContentViewKeys, "View StaticText Keys & Localized SVGs", "Content & Keys Authoring", PermissionLockPolicy.None,
            PermissionKey.ProjectRead, PermissionKey.EnvRead, PermissionKey.ContainerRead, PermissionKey.StaticTextRead, PermissionKey.SvgRead),
        new(PermissionKey.MatrixContentEditStaticText, "Create & Edit StaticText Keys (en-US + Locales)", "Content & Keys Authoring", PermissionLockPolicy.None,
            PermissionKey.StaticTextWrite),
        new(PermissionKey.MatrixContentDeleteKeys, "Soft-Delete StaticText & SVG Keys (with Reason)", "Content & Keys Authoring", PermissionLockPolicy.None,
            PermissionKey.StaticTextDelete),
        new(PermissionKey.MatrixContentUploadSvg, "Upload & Replace Per-Locale .svg Assets", "Content & Keys Authoring", PermissionLockPolicy.None,
            PermissionKey.SvgUpload),
        new(PermissionKey.MatrixContentExcelImport, "Run Smart Excel Import & Conflict Resolution", "Content & Keys Authoring", PermissionLockPolicy.None,
            PermissionKey.ExcelImport),

        new(PermissionKey.MatrixAiBatchTranslate, "Trigger Batch AI Translation (StaticText Only)", "AI & Brand Language Hub", PermissionLockPolicy.None,
            PermissionKey.AiTranslateBatch),
        new(PermissionKey.MatrixAiGlossaryTm, "Manage Project Glossary & Translation Memory", "AI & Brand Language Hub", PermissionLockPolicy.None,
            PermissionKey.GlossaryManage),
        new(PermissionKey.MatrixAiCentralConfig, "Configure Central AI Provider & Keys", "AI & Brand Language Hub", PermissionLockPolicy.AdminOnly,
            PermissionKey.AdminAccess),

        new(PermissionKey.MatrixLqaReviewApprove, "Approve / Reject Segments in LQA Review Queue", "LQA Review & Production Publishing", PermissionLockPolicy.None,
            PermissionKey.LqaReview, PermissionKey.LqaApprove),
        new(PermissionKey.MatrixLqaEditRejected, "Refine AI Drafts & Resubmit Rejected Segments", "LQA Review & Production Publishing", PermissionLockPolicy.None),
        new(PermissionKey.MatrixLqaManageContainers, "Create & Configure Project Containers", "LQA Review & Production Publishing", PermissionLockPolicy.None,
            PermissionKey.ContainerManage),
        new(PermissionKey.MatrixLqaCloneEnvs, "Clone Non-Production Environments (Dev / Stage)", "LQA Review & Production Publishing", PermissionLockPolicy.None,
            PermissionKey.EnvClone),
        new(PermissionKey.MatrixLqaProdSwitchHotfix, "Switch Active Production Alias / Emergency Hotfix", "LQA Review & Production Publishing", PermissionLockPolicy.AdminOrManagerOnly,
            PermissionKey.EnvSwitchProd, PermissionKey.EnvHotfixProd, PermissionKey.ProjectDuplicate),
        new(PermissionKey.MatrixLqaRollbackProd, "Rollback Active Production Alias", "LQA Review & Production Publishing", PermissionLockPolicy.AdminOrManagerOnly,
            PermissionKey.EnvRollbackProd),
        new(PermissionKey.MatrixLqaExportBundles, "Download Offline Delivery Bundles (.json / .xlsx / .zip)", "LQA Review & Production Publishing", PermissionLockPolicy.None,
            PermissionKey.ExportDownload),
        new(PermissionKey.MatrixLqaManageTokens, "Provision & Revoke Scoped Delivery API Tokens", "LQA Review & Production Publishing", PermissionLockPolicy.None,
            PermissionKey.DeliveryView),
        new(PermissionKey.MatrixLqaManageWebhooks, "Configure HMAC Webhook Endpoints & Test Pings", "LQA Review & Production Publishing", PermissionLockPolicy.None,
            PermissionKey.DeliveryView),

        new(PermissionKey.MatrixAuditViewTrail, "Inspect Scoped Activity Audit Trail & Diffs", "Audit & Administration", PermissionLockPolicy.None,
            PermissionKey.AuditView),
        new(PermissionKey.MatrixAuditVerifySha256, "Verify Tamper-Evident SHA-256 Hash Chain", "Audit & Administration", PermissionLockPolicy.None),
        new(PermissionKey.MatrixAdminMasterData, "Manage Allowed Domains, Webhook Hosts & Locales", "Audit & Administration", PermissionLockPolicy.AdminOnly,
            PermissionKey.AdminAccess, PermissionKey.ProjectCreate, PermissionKey.ProjectDuplicate),
        new(PermissionKey.MatrixAdminRbacManage, "Manage RBAC Role Matrix & User Scopes", "Audit & Administration", PermissionLockPolicy.AdminOnly,
            PermissionKey.AdminAccess, PermissionKey.AdminRbac),
        new(PermissionKey.MatrixAdminSqlBackup, "Trigger & Verify SQL Server Database Backups", "Audit & Administration", PermissionLockPolicy.AdminOnly,
            PermissionKey.AdminAccess, PermissionKey.AdminBackup)
    ];

    private static readonly FrozenDictionary<string, PermissionMetadata> ByKey =
        MatrixPermissions.ToFrozenDictionary(item => item.Key, StringComparer.Ordinal);

    public static FrozenSet<string> ExpandPermissions(IEnumerable<string> matrixKeys)
    {
        var expanded = new HashSet<string>(StringComparer.Ordinal);
        foreach (var key in matrixKeys)
        {
            expanded.Add(key);
            if (ByKey.TryGetValue(key, out var metadata))
            {
                foreach (var alias in metadata.Aliases)
                {
                    expanded.Add(alias);
                }
            }
        }

        return expanded.ToFrozenSet(StringComparer.Ordinal);
    }

    public static PermissionMetadata? FindByKey(string key) =>
        ByKey.GetValueOrDefault(key);
}