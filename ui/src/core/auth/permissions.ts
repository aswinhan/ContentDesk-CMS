export const RoleId = {
  ADMIN: 'role-admin',
  MANAGER: 'role-manager',
  DEVELOPER: 'role-dev',
  REVIEWER: 'role-reviewer',
  TRANSLATOR: 'role-translator',
  VIEWER: 'role-viewer',
} as const

export type RoleIdValue = (typeof RoleId)[keyof typeof RoleId]

export const Permission = {
  PROJECT_READ: 'project.read',
  PROJECT_CREATE: 'project.create',
  PROJECT_DUPLICATE: 'project.duplicate',
  ENV_READ: 'env.read',
  ENV_CLONE: 'env.clone',
  ENV_SWITCH_PROD: 'env.switch_prod',
  ENV_ROLLBACK_PROD: 'env.rollback_prod',
  ENV_HOTFIX_PROD: 'env.hotfix_prod',
  CONTAINER_READ: 'container.read',
  CONTAINER_MANAGE: 'container.manage',
  STATICTEXT_READ: 'statictext.read',
  STATICTEXT_WRITE: 'statictext.write',
  STATICTEXT_DELETE: 'statictext.delete',
  SVG_READ: 'svg.read',
  SVG_UPLOAD: 'svg.upload',
  AI_TRANSLATE_BATCH: 'ai.translate_batch',
  LQA_REVIEW: 'lqa.review',
  LQA_APPROVE: 'lqa.approve',
  GLOSSARY_MANAGE: 'glossary.manage',
  EXPORT_DOWNLOAD: 'export.download',
  EXCEL_IMPORT: 'Excel.Import',
  DELIVERY_VIEW: 'Delivery.View',
  AUDIT_VIEW: 'Audit.View',
  ADMIN_ACCESS: 'Admin.Access',
  ADMIN_RBAC: 'admin.rbac',
  ADMIN_BACKUP: 'admin.backup',
} as const

export type PermissionValue = (typeof Permission)[keyof typeof Permission]
