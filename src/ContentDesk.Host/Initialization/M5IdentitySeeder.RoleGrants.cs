namespace ContentDesk.Host.Initialization;

internal static partial class M5IdentitySeeder
{
    private static Dictionary<string, string[]> BuildDefaultRoleGrants() => new()
    {
        [RoleCode.Admin] = PermissionCatalog.MatrixPermissions.Select(p => p.Key).ToArray(),
        [RoleCode.Manager] =
        [
            PermissionKey.MatrixContentViewKeys, PermissionKey.MatrixContentEditStaticText, PermissionKey.MatrixContentDeleteKeys,
            PermissionKey.MatrixContentUploadSvg, PermissionKey.MatrixContentExcelImport, PermissionKey.MatrixAiBatchTranslate,
            PermissionKey.MatrixAiGlossaryTm, PermissionKey.MatrixLqaReviewApprove, PermissionKey.MatrixLqaEditRejected,
            PermissionKey.MatrixLqaManageContainers, PermissionKey.MatrixLqaCloneEnvs, PermissionKey.MatrixLqaProdSwitchHotfix,
            PermissionKey.MatrixLqaRollbackProd, PermissionKey.MatrixLqaExportBundles, PermissionKey.MatrixLqaManageTokens,
            PermissionKey.MatrixLqaManageWebhooks, PermissionKey.MatrixAuditViewTrail
        ],
        [RoleCode.ContentEditor] =
        [
            PermissionKey.MatrixContentViewKeys, PermissionKey.MatrixContentEditStaticText, PermissionKey.MatrixContentUploadSvg,
            PermissionKey.MatrixContentExcelImport, PermissionKey.MatrixAiBatchTranslate, PermissionKey.MatrixAiGlossaryTm,
            PermissionKey.MatrixLqaEditRejected, PermissionKey.MatrixLqaManageContainers, PermissionKey.MatrixLqaExportBundles,
            PermissionKey.MatrixAuditViewTrail
        ],
        [RoleCode.Reviewer] =
        [
            PermissionKey.MatrixContentViewKeys, PermissionKey.MatrixContentEditStaticText, PermissionKey.MatrixAiGlossaryTm,
            PermissionKey.MatrixLqaReviewApprove, PermissionKey.MatrixLqaEditRejected, PermissionKey.MatrixAuditViewTrail
        ],
        [RoleCode.Developer] =
        [
            PermissionKey.MatrixContentViewKeys, PermissionKey.MatrixContentEditStaticText, PermissionKey.MatrixContentUploadSvg,
            PermissionKey.MatrixContentExcelImport, PermissionKey.MatrixAiBatchTranslate, PermissionKey.MatrixAiGlossaryTm,
            PermissionKey.MatrixLqaManageContainers, PermissionKey.MatrixLqaExportBundles, PermissionKey.MatrixLqaManageTokens,
            PermissionKey.MatrixLqaManageWebhooks, PermissionKey.MatrixAuditViewTrail
        ],
        [RoleCode.Viewer] =
        [
            PermissionKey.MatrixContentViewKeys
        ]
    };
}