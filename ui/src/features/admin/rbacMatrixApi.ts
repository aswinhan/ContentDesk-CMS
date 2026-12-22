import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'

export const rbacRoleSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  userCount: z.number(),
  tone: z.enum(['red', 'sky', 'mint', 'primary', 'cream', 'neutral']),
  grantedKeys: z.array(z.string()),
})

export type RbacRoleRecord = z.infer<typeof rbacRoleSchema>

export const rbacMatrixResponseSchema = z.object({
  totalInternalAccounts: z.number(),
  pendingPromotionCount: z.number(),
  totalPermissionsCount: z.number(),
  roles: z.array(rbacRoleSchema),
})

export type RbacMatrixResponse = z.infer<typeof rbacMatrixResponseSchema>

export const toggleRolePermissionResponseSchema = z.object({
  role: rbacRoleSchema,
  auditHash: z.string(),
})

export interface PermissionDefinition {
  key: string
  label: string
  lockPolicy?: 'admin_only' | 'admin_manager_only'
}

export interface PermissionGroupDefinition {
  id: string
  title: string
  items: PermissionDefinition[]
}

export const PERMISSION_GROUPS: PermissionGroupDefinition[] = [
  {
    id: 'content',
    title: 'Content & Keys Authoring',
    items: [
      { key: 'content.view_keys', label: 'View StaticText Keys & Localized SVGs' },
      { key: 'content.edit_statictext', label: 'Create & Edit StaticText Keys (en-US + Locales)' },
      { key: 'content.delete_keys', label: 'Soft-Delete StaticText & SVG Keys (with Reason)' },
      { key: 'content.upload_svg', label: 'Upload & Replace Per-Locale .svg Assets' },
      { key: 'content.excel_import', label: 'Run Smart Excel Import & Conflict Resolution' },
    ],
  },
  {
    id: 'ai',
    title: 'AI & Brand Language Hub',
    items: [
      { key: 'ai.batch_translate', label: 'Trigger Batch AI Translation (StaticText Only)' },
      { key: 'ai.glossary_tm', label: 'Manage Project Glossary & Translation Memory' },
      {
        key: 'ai.central_config',
        label: 'Configure Central AI Provider & Keys',
        lockPolicy: 'admin_only',
      },
    ],
  },
  {
    id: 'lqa-prod',
    title: 'LQA Review & Production Publishing',
    items: [
      { key: 'lqa.review_approve', label: 'Approve / Reject Segments in LQA Review Queue' },
      { key: 'lqa.edit_rejected', label: 'Refine AI Drafts & Resubmit Rejected Segments' },
      { key: 'lqa.manage_containers', label: 'Create & Configure Project Containers' },
      { key: 'lqa.clone_envs', label: 'Clone Non-Production Environments (Dev / Stage)' },
      {
        key: 'lqa.prod_switch_hotfix',
        label: 'Switch Active Production Alias / Emergency Hotfix',
        lockPolicy: 'admin_manager_only',
      },
      {
        key: 'lqa.rollback_prod',
        label: 'Rollback Active Production Alias',
        lockPolicy: 'admin_manager_only',
      },
      { key: 'lqa.export_bundles', label: 'Download Offline Delivery Bundles (.json / .xlsx / .zip)' },
      { key: 'lqa.manage_tokens', label: 'Provision & Revoke Scoped Delivery API Tokens' },
      { key: 'lqa.manage_webhooks', label: 'Configure HMAC Webhook Endpoints & Test Pings' },
    ],
  },
  {
    id: 'admin',
    title: 'Audit & Administration',
    items: [
      { key: 'audit.view_trail', label: 'Inspect Scoped Activity Audit Trail & Diffs' },
      { key: 'audit.verify_sha256', label: 'Verify Tamper-Evident SHA-256 Hash Chain' },
      {
        key: 'admin.master_data',
        label: 'Manage Allowed Domains, Webhook Hosts & Locales',
        lockPolicy: 'admin_only',
      },
      {
        key: 'admin.rbac_manage',
        label: 'Manage RBAC Role Matrix & User Scopes',
        lockPolicy: 'admin_only',
      },
      {
        key: 'admin.sql_backup',
        label: 'Trigger & Verify SQL Server Database Backups',
        lockPolicy: 'admin_only',
      },
    ],
  },
]

export function isPermissionLockedForRole(
  perm: PermissionDefinition,
  roleId: string,
): { locked: boolean; badgeLabel?: string } {
  if (roleId === 'role-admin') {
    return { locked: true, badgeLabel: 'Admin Full Access' }
  }
  if (perm.lockPolicy === 'admin_only') {
    return { locked: true, badgeLabel: 'Locked to Admin' }
  }
  if (perm.lockPolicy === 'admin_manager_only' && roleId !== 'role-manager') {
    return { locked: true, badgeLabel: 'Strictly Admin & Manager Only' }
  }
  return { locked: false }
}

export function useRbacMatrix() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['admin', 'rbac', 'matrix', user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () =>
      apiRequest('/admin/rbac/matrix', {
        schema: rbacMatrixResponseSchema,
      }),
  })
}

export function useToggleRolePermission() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const queryKey = ['admin', 'rbac', 'matrix', user?.id ?? 'anon']

  return useMutation({
    mutationFn: (input: { roleId: string; permissionKey: string; enabled: boolean }) =>
      apiRequest(`/admin/rbac/roles/${encodeURIComponent(input.roleId)}/permissions`, {
        method: 'PATCH',
        body: { permissionKey: input.permissionKey, enabled: input.enabled },
        schema: toggleRolePermissionResponseSchema,
      }),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<RbacMatrixResponse>(queryKey)
      if (previous) {
        queryClient.setQueryData<RbacMatrixResponse>(queryKey, {
          ...previous,
          roles: previous.roles.map((role) => {
            if (role.id !== variables.roleId) return role
            const hasKey = role.grantedKeys.includes(variables.permissionKey)
            const nextKeys = variables.enabled
              ? hasKey
                ? role.grantedKeys
                : [...role.grantedKeys, variables.permissionKey]
              : role.grantedKeys.filter((k) => k !== variables.permissionKey)
            return { ...role, grantedKeys: nextKeys }
          }),
        })
      }
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous)
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rbac'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export const userScopeEntrySchema = z.object({
  projectId: z.string(),
  environmentIds: z.array(z.string()),
  containerSelection: z.string(),
  localeSelection: z.string(),
})

export type UserScopeEntry = z.infer<typeof userScopeEntrySchema>

export const rbacUserRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  initials: z.string(),
  roleId: z.string(),
  roleName: z.string(),
  status: z.enum(['Active', 'Locked', 'Deactivated']),
  isNewSelfSignup: z.boolean().optional(),
  mustChangePassword: z.boolean().optional(),
  restrictAuditAccess: z.boolean(),
  blockSoftDeleteOverride: z.boolean(),
  scopes: z.array(userScopeEntrySchema),
})

export type RbacUserRecord = z.infer<typeof rbacUserRecordSchema>

export const rbacUsersResponseSchema = z.object({
  users: z.array(rbacUserRecordSchema),
  roles: z.array(z.object({ id: z.string(), name: z.string() })),
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      activeProdEnvId: z.string(),
    }),
  ),
  environments: z.array(
    z.object({
      id: z.string(),
      projectId: z.string(),
      name: z.string(),
      isActiveProduction: z.boolean(),
    }),
  ),
})

export type RbacUsersResponse = z.infer<typeof rbacUsersResponseSchema>

export const updateUserScopeResponseSchema = z.object({
  user: rbacUserRecordSchema,
  auditHash: z.string(),
})

export const tempPasswordResponseSchema = z.object({
  tempPassword: z.string(),
  auditHash: z.string(),
})

export const createRbacUserResponseSchema = z.object({
  user: rbacUserRecordSchema,
  tempPassword: z.string(),
  auditHash: z.string(),
})

export function useRbacUsers() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['admin', 'rbac', 'users', user?.id ?? 'anon'],
    enabled: Boolean(user),
    queryFn: () =>
      apiRequest('/admin/rbac/users', {
        schema: rbacUsersResponseSchema,
      }),
  })
}

export function useUpdateUserScope() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      userId: string
      roleId: string
      status: 'Active' | 'Locked' | 'Deactivated'
      restrictAuditAccess: boolean
      blockSoftDeleteOverride: boolean
      scopes: UserScopeEntry[]
    }) =>
      apiRequest(`/admin/rbac/users/${encodeURIComponent(input.userId)}`, {
        method: 'PUT',
        body: {
          roleId: input.roleId,
          status: input.status,
          restrictAuditAccess: input.restrictAuditAccess,
          blockSoftDeleteOverride: input.blockSoftDeleteOverride,
          scopes: input.scopes,
        },
        schema: updateUserScopeResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rbac'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export function useGenerateTempPassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) =>
      apiRequest(`/admin/rbac/users/${encodeURIComponent(userId)}/temp-password`, {
        method: 'POST',
        schema: tempPasswordResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rbac', 'users'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export function useCreateRbacUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      name: string
      email: string
      roleId: string
      scopes: UserScopeEntry[]
    }) =>
      apiRequest('/admin/rbac/users', {
        method: 'POST',
        body: input,
        schema: createRbacUserResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rbac'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

