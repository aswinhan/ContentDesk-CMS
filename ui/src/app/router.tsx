import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { Permission } from '@/core/auth/permissions'
import { RequireAuth } from '@/core/auth/RequireAuth'
import { RoutePermissionGuard } from '@/core/auth/RoutePermissionGuard'
import { AppShell } from '@/design-system/layout/AppShell'
import { AuthSetupPage } from '@/features/auth/AuthSetupPage'
import { SignInPage } from '@/features/auth/SignInPage'
import { ContainersHubPage } from '@/features/containers/ContainersHubPage'
import { ContainerWorkspacePage } from '@/features/containers/ContainerWorkspacePage'
import { ApiWebhooksPage } from '@/features/delivery/ApiWebhooksPage'
import { DeliveryPage } from '@/features/delivery/DeliveryPage'
import { ActivityAuditPage } from '@/features/admin/ActivityAuditPage'
import { MasterDataPage } from '@/features/admin/MasterDataPage'
import { RbacMatrixPage } from '@/features/admin/RbacMatrixPage'
import { SqlBackupPage } from '@/features/admin/SqlBackupPage'
import { StaticTextEditorPage } from '@/features/editors/StaticTextEditorPage'
import { SvgLocaleManagerPage } from '@/features/editors/SvgLocaleManagerPage'
import { ExcelImportPage } from '@/features/excel-import/ExcelImportPage'
import { LanguageHubPage } from '@/features/language-hub/LanguageHubPage'
import { LqaReviewQueuePage } from '@/features/lqa/LqaReviewQueuePage'
import { EnvironmentsPage } from '@/features/environments/EnvironmentsPage'
import { DashboardPage } from '@/features/projects/DashboardPage'

export const appRoutes: RouteObject[] = [
  {
    path: '/signin',
    element: <SignInPage />,
  },
  {
    path: '/login',
    element: <Navigate to="/signin" replace />,
  },
  {
    path: '/signup',
    element: <AuthSetupPage initialMode="signup" />,
  },
  {
    path: '/force-reset',
    element: <AuthSetupPage initialMode="force-reset" />,
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      {
        path: 'environments',
        element: <EnvironmentsPage />,
      },
      {
        path: 'projects/:projectId/environments',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.ENV_READ]} checkProjectScope>
            <EnvironmentsPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'containers',
        element: <ContainersHubPage />,
      },
      {
        path: 'projects/:projectId/envs/:envId/containers',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.CONTAINER_READ]} checkProjectScope>
            <ContainersHubPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'projects/:projectId/envs/:envId/containers/:containerId',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.CONTAINER_READ]} checkProjectScope>
            <ContainerWorkspacePage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'containers/statictext',
        element: <ContainerWorkspacePage />,
      },
      {
        path: 'containers/svg',
        element: <ContainerWorkspacePage defaultTab="svg" />,
      },
      {
        path: 'projects/:projectId/envs/:envId/containers/:containerId/static-texts/new',
        element: <StaticTextEditorPage forceNew />,
      },
      {
        path: 'projects/:projectId/envs/:envId/containers/:containerId/static-texts/:keyId',
        element: <StaticTextEditorPage />,
      },
      {
        path: 'editor/statictext',
        element: <StaticTextEditorPage />,
      },
      {
        path: 'projects/:projectId/envs/:envId/containers/:containerId/svgs/:keyId',
        element: <SvgLocaleManagerPage />,
      },
      {
        path: 'editor/svg',
        element: <SvgLocaleManagerPage />,
      },
      {
        path: 'lqa',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.LQA_REVIEW]}>
            <LqaReviewQueuePage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'lqa-queue',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.LQA_REVIEW]}>
            <LqaReviewQueuePage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'language-hub',
        element: (
          <RoutePermissionGuard
            requiredPermissions={[
              Permission.GLOSSARY_MANAGE,
              Permission.STATICTEXT_WRITE,
              Permission.LQA_REVIEW,
            ]}
          >
            <LanguageHubPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'excel-import',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.EXCEL_IMPORT]}>
            <ExcelImportPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'delivery',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.DELIVERY_VIEW]}>
            <DeliveryPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'api-webhooks',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.DELIVERY_VIEW]}>
            <ApiWebhooksPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'admin/master-data',
        element: (
          <RoutePermissionGuard
            requiredPermissions={[Permission.ADMIN_RBAC, Permission.ADMIN_ACCESS]}
          >
            <MasterDataPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'admin/rbac',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.ADMIN_RBAC]}>
            <RbacMatrixPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'admin/audit',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.AUDIT_VIEW]}>
            <ActivityAuditPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'activity-audit',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.AUDIT_VIEW]}>
            <ActivityAuditPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'admin/backup',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.ADMIN_BACKUP]}>
            <SqlBackupPage />
          </RoutePermissionGuard>
        ),
      },
      {
        path: 'admin/backups',
        element: (
          <RoutePermissionGuard requiredPermissions={[Permission.ADMIN_BACKUP]}>
            <SqlBackupPage />
          </RoutePermissionGuard>
        ),
      },
    ],
  },
]

export const router = createBrowserRouter(appRoutes)
