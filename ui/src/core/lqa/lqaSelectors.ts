import type { AuthUser } from '@/core/auth/AuthProvider'
import { Permission } from '@/core/auth/permissions'
import type { MockLqaQueueItem } from '@/mocks/db'

export function canAccessLqaQueue(user: AuthUser | null | undefined): boolean {
  if (!user) return false
  return user.permissions.includes(Permission.LQA_REVIEW)
}

export function selectScopedLqaItems(
  items: readonly MockLqaQueueItem[],
  user: AuthUser | null | undefined,
): MockLqaQueueItem[] {
  if (!user || !canAccessLqaQueue(user)) return []
  return items.filter((item) =>
    user.scopes.some(
      (scope) =>
        scope.projectId === item.projectId &&
        scope.environmentIds.includes(item.environmentId),
    ),
  )
}

export function selectScopedLqaCount(
  items: readonly MockLqaQueueItem[],
  user: AuthUser | null | undefined,
): number {
  return selectScopedLqaItems(items, user).length
}
