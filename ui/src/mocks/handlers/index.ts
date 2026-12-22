import { http, HttpResponse } from 'msw'
import { Permission } from '@/core/auth/permissions'
import { selectScopedLqaItems } from '@/core/lqa/lqaSelectors'
import { runDeterministicRuleQa } from '@/core/qa/deterministicRuleQa'
import { getUserWithPermissions, mockDb, mockTargetLocales12 } from '@/mocks/db'

const BASE = '/api/v1'

function getActiveUserWithPermissions() {
  const user = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
  return user ? getUserWithPermissions(user) : null
}

function forbiddenResponse(detail = 'You do not have permission to perform this action.') {
  return HttpResponse.json({ title: 'Forbidden', status: 403, detail }, { status: 403 })
}

function requireMswPermission(permission: string, detail?: string) {
  const user = getActiveUserWithPermissions()
  if (!user || !user.permissions.includes(permission)) {
    return forbiddenResponse(detail)
  }
  return null
}

function requireMswAnyPermission(permissions: string[], detail?: string) {
  const user = getActiveUserWithPermissions()
  if (!user || !permissions.some((p) => user.permissions.includes(p))) {
    return forbiddenResponse(detail)
  }
  return null
}

export const handlers = [
  // Auth
  http.get(`${BASE}/auth/me`, () => {
    const user = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    if (!user) {
      return HttpResponse.json(
        { title: 'Unauthorized', status: 401, detail: 'No active session.' },
        { status: 401 },
      )
    }
    return HttpResponse.json(getUserWithPermissions(user))
  }),

  http.post(`${BASE}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as {
      email?: string
      password?: string
      rememberMe?: boolean
    }
    const email = body.email?.trim().toLowerCase() ?? ''
    if (!email.endsWith('@in.abb.com')) {
      return HttpResponse.json(
        {
          title: 'Invalid domain',
          status: 400,
          detail: 'Only internal @in.abb.com corporate accounts are permitted.',
        },
        { status: 400 },
      )
    }
    const found = mockDb.users.find((u) => u.email.toLowerCase() === email)
    const isValidMockPassword = body.password === 'ABB@ContentDesk2026'
    if (!found || !body.password || !isValidMockPassword) {
      return HttpResponse.json(
        {
          title: 'Invalid credentials',
          status: 401,
          detail: 'Invalid @in.abb.com email or workspace password.',
        },
        { status: 401 },
      )
    }
    mockDb.currentUserEmail = found.email
    return HttpResponse.json({
      accessToken: `mock-jwt-${found.id}-${Date.now()}`,
      user: getUserWithPermissions(found),
    })
  }),

  http.post(`${BASE}/auth/refresh`, () => {
    const user = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    if (!user) {
      return HttpResponse.json({ title: 'Session expired', status: 401 }, { status: 401 })
    }
    return HttpResponse.json({
      accessToken: `mock-jwt-refreshed-${user.id}-${Date.now()}`,
    })
  }),

  http.post(`${BASE}/auth/logout`, () => {
    mockDb.currentUserEmail = ''
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(`${BASE}/auth/signup`, async ({ request }) => {
    const body = (await request.json()) as {
      fullName?: string
      email?: string
      password?: string
    }
    const fullName = body.fullName?.trim() ?? ''
    const email = body.email?.trim().toLowerCase() ?? ''
    if (!email.endsWith('@in.abb.com')) {
      return HttpResponse.json(
        {
          title: 'Invalid domain',
          status: 400,
          detail: 'Only internal @in.abb.com corporate accounts are permitted.',
        },
        { status: 400 },
      )
    }
    const existing = mockDb.users.find((u) => u.email.toLowerCase() === email)
    if (existing) {
      return HttpResponse.json(
        {
          title: 'Account exists',
          status: 409,
          detail: 'An account with this @in.abb.com email already exists.',
        },
        { status: 409 },
      )
    }
    const parts = fullName.split(/\s+/).filter(Boolean)
    const initials =
      parts.length >= 2
        ? `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase()
        : fullName.slice(0, 2).toUpperCase() || 'NV'

    const newUser = {
      id: `usr-${Date.now()}`,
      email,
      name: fullName || email.split('@')[0] || 'New Viewer',
      initials,
      roleId: 'role-viewer',
      roleName: 'Viewer',
      mustChangePassword: false,
      scopes: [],
    }
    mockDb.users.push(newUser)
    mockDb.currentUserEmail = newUser.email
    return HttpResponse.json(
      {
        accessToken: `mock-jwt-${newUser.id}-${Date.now()}`,
        user: getUserWithPermissions(newUser),
      },
      { status: 201 },
    )
  }),

  http.post(`${BASE}/auth/change-password`, async ({ request }) => {
    const body = (await request.json()) as {
      currentTempPassword?: string
      newPassword?: string
    }
    const validTempPasswords = ['ABB@ContentDesk2026', 'Temp#Admin2026']
    if (!body.currentTempPassword || !validTempPasswords.includes(body.currentTempPassword)) {
      return HttpResponse.json(
        {
          title: 'Invalid temporary password',
          status: 401,
          detail: 'The current temporary password is incorrect or expired.',
        },
        { status: 401 },
      )
    }
    const targetUser =
      mockDb.users.find((u) => u.email === mockDb.currentUserEmail) ??
      mockDb.users.find((u) => u.mustChangePassword) ??
      mockDb.users[0]!
    targetUser.mustChangePassword = false
    mockDb.currentUserEmail = targetUser.email
    return HttpResponse.json({
      accessToken: `mock-jwt-${targetUser.id}-${Date.now()}`,
      user: getUserWithPermissions(targetUser),
    })
  }),

  http.post(`${BASE}/auth/dev-persona`, async ({ request }) => {
    const body = (await request.json()) as { email?: string }
    const found = mockDb.users.find((u) => u.email === body.email)
    if (!found) {
      return HttpResponse.json({ title: 'Persona not found', status: 404 }, { status: 404 })
    }
    mockDb.currentUserEmail = found.email
    return HttpResponse.json({
      accessToken: `mock-jwt-persona-${found.id}-${Date.now()}`,
      user: getUserWithPermissions(found),
    })
  }),

  // Scoped Projects & Environments
  http.get(`${BASE}/projects`, () => {
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const allowedIds = new Set(current?.scopes.map((s) => s.projectId) ?? [])
    return HttpResponse.json(mockDb.projects.filter((p) => allowedIds.has(p.id)))
  }),

  http.get(`${BASE}/projects/check-name`, ({ request }) => {
    const url = new URL(request.url)
    const rawName = (url.searchParams.get('name') ?? '').trim()
    const normalizedSlug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    const exists = mockDb.projects.some(
      (p) =>
        p.name.toLowerCase() === rawName.toLowerCase() ||
        (normalizedSlug.length > 0 && p.slug === normalizedSlug),
    )
    return HttpResponse.json({
      available: rawName.length >= 2 && !exists,
      normalizedSlug,
    })
  }),

  http.post(`${BASE}/projects`, async ({ request }) => {
    const denied = requireMswPermission(
      Permission.PROJECT_CREATE,
      'Only Admins can create new projects.',
    )
    if (denied) return denied
    const body = (await request.json()) as {
      name?: string
      description?: string
      iconName?: 'cpu' | 'shopping-cart' | 'zap'
      localeCount?: number
    }
    const name = body.name?.trim() ?? ''
    if (name.length < 2) {
      return HttpResponse.json(
        { title: 'Invalid project name', status: 400, detail: 'Project name must be at least 2 characters.' },
        { status: 400 },
      )
    }
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (mockDb.projects.some((p) => p.name.toLowerCase() === name.toLowerCase() || p.slug === slug)) {
      return HttpResponse.json(
        { title: 'Duplicate name', status: 409, detail: 'A project with this name already exists.' },
        { status: 409 },
      )
    }
    const id = `proj-${slug}-${Date.now().toString(36)}`
    const envDevId = `env-${slug}-dev`
    const envProdId = `env-${slug}-prod-v1`
    const slotCycle: Array<'sky' | 'mint' | 'peach'> = ['sky', 'mint', 'peach']
    const slotColor = slotCycle[mockDb.projects.length % 3] ?? 'sky'
    const newProject = {
      id,
      slug,
      name,
      description: body.description?.trim() || 'Localized product workspace with mandatory en-US base',
      activeProdEnvId: envProdId,
      activeProdLabel: 'prod-v1',
      envCount: 2,
      staticTextCount: 0,
      svgCount: 0,
      localeCount: body.localeCount ?? 12,
      completionPct: 100,
      segmentBreakdown: { publishedPct: 100, approvedPct: 0, draftPct: 0 },
      pendingLqaCount: 0,
      contributors: ['AR'],
      iconName: body.iconName ?? 'cpu',
      slotColor,
    }
    mockDb.projects.push(newProject)
    mockDb.environments.push(
      {
        id: envDevId,
        projectId: id,
        name: 'dev',
        isActiveProduction: false,
        clonedFrom: 'Base',
        containerCount: 1,
        keyCount: 0,
        svgCount: 0,
        statusKind: 'active_dev',
        statusLabel: 'Active Dev',
        pendingChecksErrors: 0,
        updatedAt: 'Just now',
      },
      {
        id: envProdId,
        projectId: id,
        name: 'prod-v1',
        isActiveProduction: true,
        clonedFrom: 'Initial Release',
        containerCount: 1,
        keyCount: 0,
        svgCount: 0,
        statusKind: 'active_prod',
        statusLabel: 'Active Production',
        pendingChecksErrors: 0,
        updatedAt: 'Just now',
      },
    )
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    if (current) {
      current.scopes.push({ projectId: id, environmentIds: [envDevId, envProdId] })
    }
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorName: current?.name ?? 'Aswin Rajan',
      actorEmail: current?.email ?? 'aswin.rajan@in.abb.com',
      action: 'PROJECT_CREATE',
      projectId: id,
      environmentName: 'dev',
      targetKey: `project.${slug}`,
      beforeValue: '—',
      afterValue: `${name} (en-US base locked)`,
      sha256Hash: 'a1b2c3d4e5f60718293a4b5c6d7e8f90',
    })
    return HttpResponse.json(newProject, { status: 201 })
  }),

  http.post(`${BASE}/projects/:projectId/duplicate`, async ({ params, request }) => {
    const denied = requireMswPermission(
      Permission.PROJECT_DUPLICATE,
      'You do not have permission to duplicate projects.',
    )
    if (denied) return denied
    const sourceId = String(params.projectId)
    const source = mockDb.projects.find((p) => p.id === sourceId)
    if (!source) {
      return HttpResponse.json({ title: 'Project not found', status: 404 }, { status: 404 })
    }
    const body = (await request.json()) as {
      name?: string
      description?: string
      includeEnvironments?: boolean
    }
    const name = body.name?.trim() || `${source.name} Copy`
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (mockDb.projects.some((p) => p.name.toLowerCase() === name.toLowerCase() || p.slug === slug)) {
      return HttpResponse.json(
        { title: 'Duplicate name', status: 409, detail: 'A project with this name already exists.' },
        { status: 409 },
      )
    }

    const newId = `proj-${slug}-${Date.now().toString(36)}`
    const envDevId = `env-${slug}-dev`
    const envProdId = `env-${slug}-prod-v1`
    const slotCycle: Array<'sky' | 'mint' | 'peach'> = ['sky', 'mint', 'peach']
    const duplicated = {
      ...source,
      id: newId,
      slug,
      name,
      description: body.description?.trim() || source.description,
      activeProdEnvId: envProdId,
      activeProdLabel: 'prod-v1',
      envCount: body.includeEnvironments === false ? 1 : source.envCount,
      slotColor: slotCycle[mockDb.projects.length % 3] ?? source.slotColor,
    }
    mockDb.projects.push(duplicated)
    mockDb.environments.push(
      {
        id: envDevId,
        projectId: newId,
        name: 'dev',
        isActiveProduction: false,
        clonedFrom: 'Base',
        containerCount: 3,
        keyCount: source.staticTextCount,
        svgCount: source.svgCount,
        statusKind: 'active_dev',
        statusLabel: 'Active Dev',
        pendingChecksErrors: 0,
        updatedAt: 'Just now',
      },
      {
        id: envProdId,
        projectId: newId,
        name: 'prod-v1',
        isActiveProduction: true,
        clonedFrom: `Cloned from ${source.name}`,
        containerCount: 3,
        keyCount: source.staticTextCount,
        svgCount: source.svgCount,
        statusKind: 'active_prod',
        statusLabel: 'Active Production',
        pendingChecksErrors: 0,
        updatedAt: 'Just now',
      },
    )
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    if (current) {
      current.scopes.push({ projectId: newId, environmentIds: [envDevId, envProdId] })
    }
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorName: current?.name ?? 'Aswin Rajan',
      actorEmail: current?.email ?? 'aswin.rajan@in.abb.com',
      action: 'PROJECT_DUPLICATE',
      projectId: newId,
      environmentName: 'prod-v1',
      targetKey: `project.${slug}`,
      beforeValue: source.name,
      afterValue: `${name} (${source.staticTextCount} keys, ${source.svgCount} SVGs)`,
      sha256Hash: 'f0e1d2c3b4a5968778695a4b3c2d1e0f',
    })

    const jobId = `job-dup-${Date.now()}`
    mockDb.jobs.set(jobId, {
      jobId,
      title: `Duplicating ${source.name} → ${name}`,
      stage: 'Cloning containers, StaticText keys & en-US base...',
      progress: 18,
      status: 'running',
      ticks: 0,
      invalidateKeys: ['projects', 'dashboard-summary'],
    })
    return HttpResponse.json({ jobId, projectId: newId }, { status: 202 })
  }),

  http.get(`${BASE}/dashboard/summary`, () => {
    const current = getActiveUserWithPermissions()
    const allowedIds = new Set(current?.scopes.map((s) => s.projectId) ?? [])
    const scopedProjects = mockDb.projects.filter((p) => allowedIds.has(p.id))
    const canReviewLqa = Boolean(current?.permissions.includes(Permission.LQA_REVIEW))
    const canViewAudit = Boolean(current?.permissions.includes(Permission.AUDIT_VIEW))

    const scopedLqaQueueItems = selectScopedLqaItems(mockDb.lqaQueueItems, current)
    const lqaQueue = canReviewLqa
      ? mockDb.lqaPreviewItems
          .filter((item) => allowedIds.has(item.projectId))
          .slice(0, 3)
      : []
    const recentAudit = canViewAudit
      ? mockDb.auditLogs
          .filter((log) => allowedIds.has(log.projectId))
          .slice(0, 3)
      : []
    const ruleQaFlagsCount = canReviewLqa
      ? scopedLqaQueueItems.filter((item) => item.category === 'qa_error').length
      : 0
    const aiDraftsCount = canReviewLqa
      ? Math.max(0, scopedLqaQueueItems.length - ruleQaFlagsCount)
      : 0
    const activeLocalesCount =
      scopedProjects.length === 0 ? 0 : scopedProjects.length >= 3 ? 24 : 14
    return HttpResponse.json({
      lqaQueue,
      recentAudit,
      ruleQaFlagsCount,
      aiDraftsCount,
      activeLocalesCount,
    })
  }),

  http.get(`${BASE}/projects/:projectId/environments`, ({ params }) => {
    const projectId = String(params.projectId)
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const scope = current?.scopes.find((s) => s.projectId === projectId)
    if (!scope) {
      return HttpResponse.json(
        { title: 'Forbidden', status: 403, detail: 'Project is outside your RBAC scope.' },
        { status: 403 },
      )
    }
    const allowedEnvIds = new Set(scope.environmentIds)
    const items = mockDb.environments.filter(
      (e) => e.projectId === projectId && allowedEnvIds.has(e.id),
    )
    return HttpResponse.json(items)
  }),

  http.get(`${BASE}/projects/:projectId/environments/check-name`, ({ params, request }) => {
    const projectId = String(params.projectId)
    const url = new URL(request.url)
    const rawName = (url.searchParams.get('name') ?? '').trim()
    const normalizedName = rawName
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    const exists = mockDb.environments.some(
      (e) =>
        e.projectId === projectId &&
        (e.name.toLowerCase() === rawName.toLowerCase() ||
          (normalizedName.length > 0 && e.name.toLowerCase() === normalizedName)),
    )
    return HttpResponse.json({
      available: normalizedName.length >= 2 && !exists,
      normalizedName,
    })
  }),

  http.post(`${BASE}/projects/:projectId/environments/clone`, async ({ params, request }) => {
    const denied = requireMswPermission(
      Permission.ENV_CLONE,
      'Your role cannot create or clone environments.',
    )
    if (denied) return denied
    const projectId = String(params.projectId)
    const activeUser = getActiveUserWithPermissions()
    if (!activeUser?.scopes.some((s) => s.projectId === projectId)) {
      return forbiddenResponse('Project is outside your RBAC scope.')
    }
    const body = (await request.json()) as {
      sourceEnvId?: string
      newName?: string
      notes?: string
      copyContent?: boolean
    }
    const copyContent = body.copyContent !== false
    const sourceEnv = copyContent
      ? mockDb.environments.find((e) => e.projectId === projectId && e.id === body.sourceEnvId)
      : undefined
    if (copyContent && !sourceEnv) {
      return HttpResponse.json(
        { title: 'Source environment not found', status: 404 },
        { status: 404 },
      )
    }
    const normalizedName = (body.newName ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (normalizedName.length < 2) {
      return HttpResponse.json(
        { title: 'Invalid environment name', status: 400, detail: 'Name must be at least 2 characters.' },
        { status: 400 },
      )
    }
    const exists = mockDb.environments.some(
      (e) => e.projectId === projectId && e.name.toLowerCase() === normalizedName,
    )
    if (exists) {
      return HttpResponse.json(
        { title: 'Environment name already exists', status: 409, detail: `Environment "${normalizedName}" already exists in this project.` },
        { status: 409 },
      )
    }

    const newEnvId = `env-${projectId.replace('proj-', '')}-${normalizedName}-${Date.now().toString(36)}`
    const jobId = `job-clone-${Date.now()}`
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)

    mockDb.jobs.set(jobId, {
      jobId,
      title: copyContent && sourceEnv ? `Cloning ${sourceEnv.name} → ${normalizedName}` : `Creating ${normalizedName}`,
      stage:
        copyContent && sourceEnv
          ? `Copying ${sourceEnv.keyCount.toLocaleString()} StaticText & ${sourceEnv.svgCount} SVGs (18%)`
          : `Initializing empty environment ${normalizedName} (18%)`,
      progress: 18,
      status: 'running',
      ticks: 0,
      invalidateKeys: ['environments', 'projects'],
      onComplete: () => {
        const clonedEnv = {
          id: newEnvId,
          projectId,
          name: normalizedName,
          isActiveProduction: false,
          clonedFrom: copyContent && sourceEnv ? `Cloned from ${sourceEnv.name}` : 'Empty Base',
          containerCount: copyContent && sourceEnv ? sourceEnv.containerCount : 0,
          keyCount: copyContent && sourceEnv ? sourceEnv.keyCount : 0,
          svgCount: copyContent && sourceEnv ? sourceEnv.svgCount : 0,
          statusKind: 'ready_release' as const,
          statusLabel: 'Ready for Release',
          pendingChecksErrors: 0,
          updatedAt: 'Just now',
        }
        mockDb.environments.splice(1, 0, clonedEnv)
        if (current) {
          const scope = current.scopes.find((s) => s.projectId === projectId)
          if (scope && !scope.environmentIds.includes(newEnvId)) {
            scope.environmentIds.push(newEnvId)
          }
        }
        const proj = mockDb.projects.find((p) => p.id === projectId)
        if (proj) {
          proj.envCount += 1
        }
        mockDb.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
          actorName: current?.name ?? 'Aswin Rajan',
          actorEmail: current?.email ?? 'aswin.rajan@in.abb.com',
          action: copyContent ? 'ENV_CLONE_COMPLETED' : 'ENV_CREATED',
          projectId,
          environmentName: normalizedName,
          targetKey: `env.${normalizedName}`,
          beforeValue: copyContent && sourceEnv ? `${sourceEnv.name} (${sourceEnv.keyCount} keys)` : 'Empty Base',
          afterValue: `${normalizedName} (${clonedEnv.keyCount} keys, ${clonedEnv.svgCount} SVGs)`,
          sha256Hash: 'b3d1e8f0a2c47591d6e8f0a1b2c3d4e5',
          hotfixReason: body.notes?.trim() || undefined,
        })
      },
    })

    return HttpResponse.json({ jobId }, { status: 202 })
  }),

  http.post(
    `${BASE}/projects/:projectId/environments/:envId/activate-prod`,
    async ({ params, request }) => {
      const denied = requireMswAnyPermission(
        [Permission.ENV_SWITCH_PROD, Permission.ENV_ROLLBACK_PROD],
        'Only Admins or Managers can switch or roll back Active Production.',
      )
      if (denied) return denied
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const body = (await request.json().catch(() => ({}))) as { reason?: string }
      const target = mockDb.environments.find(
        (e) => e.projectId === projectId && e.id === envId,
      )
      if (!target) {
        return HttpResponse.json({ title: 'Environment not found', status: 404 }, { status: 404 })
      }
      const prevProd = mockDb.environments.find(
        (e) => e.projectId === projectId && e.isActiveProduction,
      )
      if (prevProd && prevProd.id !== target.id) {
        prevProd.isActiveProduction = false
        prevProd.statusKind = 'rollback_target'
        prevProd.statusLabel = 'Rollback Target'
        prevProd.clonedFrom = 'Previous Prod'
      }
      target.isActiveProduction = true
      target.statusKind = 'active_prod'
      target.statusLabel = 'Active Production'

      const proj = mockDb.projects.find((p) => p.id === projectId)
      if (proj) {
        proj.activeProdEnvId = target.id
        proj.activeProdLabel = target.name
      }
      const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      mockDb.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
        actorName: current?.name ?? 'Aswin Rajan',
        actorEmail: current?.email ?? 'aswin.rajan@in.abb.com',
        action: 'PROD_ALIAS_SWITCH',
        projectId,
        environmentName: target.name,
        targetKey: 'alias.active_production',
        beforeValue: prevProd ? prevProd.name : '—',
        afterValue: target.name,
        sha256Hash: 'c4e2f1a098b76543d2e1f0a9b8c7d6e5',
        hotfixReason: body.reason?.trim() || 'Zero-downtime alias switch',
      })
      mockDb.webhookDeliveries.unshift({
        id: `del-${Date.now()}`,
        event: 'production.alias_switched',
        statusCode: 200,
        durationMs: 39,
        timestamp: 'Just now',
        signaturePreview: `X-ContentDesk-Signature: t=${Math.floor(Date.now() / 1000)},v1=e7a1b3c94f02...`,
        endpointUrl: mockDb.webhookConfig.endpointUrl,
      })
      return HttpResponse.json(target)
    },
  ),

  http.get(`${BASE}/environments`, ({ request }) => {
    const url = new URL(request.url)
    const projectId = url.searchParams.get('projectId')
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const scopeMap = new Map(current?.scopes.map((s) => [s.projectId, new Set(s.environmentIds)]) ?? [])
    const items = mockDb.environments.filter((e) => {
      if (projectId && e.projectId !== projectId) return false
      return scopeMap.get(e.projectId)?.has(e.id) ?? false
    })
    return HttpResponse.json(items)
  }),

  http.get(`${BASE}/projects/:projectId/envs/:envId/containers`, ({ params }) => {
    const projectId = String(params.projectId)
    const envId = String(params.envId)
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const scope = current?.scopes.find((s) => s.projectId === projectId)
    if (!scope || !scope.environmentIds.includes(envId)) {
      return HttpResponse.json(
        { title: 'Forbidden', status: 403, detail: 'Environment is outside your RBAC scope.' },
        { status: 403 },
      )
    }
    const items = mockDb.containers.filter(
      (c) =>
        (c.projectId === projectId || projectId !== 'proj-zelda') &&
        (!c.environmentId || c.environmentId === envId),
    )
    // For non-Zelda projects that don't have custom containers yet, scope to projectId
    const scoped =
      projectId === 'proj-zelda'
        ? items.filter((c) => c.projectId === projectId)
        : mockDb.containers.filter((c) => c.projectId === projectId)
    return HttpResponse.json(scoped.length > 0 ? scoped : items.slice(0, 3))
  }),

  http.get(`${BASE}/projects/:projectId/envs/:envId/containers/check-name`, ({ params, request }) => {
    const projectId = String(params.projectId)
    const url = new URL(request.url)
    const rawName = (url.searchParams.get('name') ?? '').trim()
    const normalizedSlug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    const exists = mockDb.containers.some(
      (c) =>
        c.projectId === projectId &&
        (c.name.toLowerCase() === rawName.toLowerCase() ||
          (normalizedSlug.length > 0 && c.slug === normalizedSlug)),
    )
    return HttpResponse.json({
      available: normalizedSlug.length >= 2 && !exists,
      normalizedSlug,
    })
  }),

  http.post(`${BASE}/projects/:projectId/envs/:envId/containers`, async ({ params, request }) => {
    const denied = requireMswPermission(
      Permission.CONTAINER_MANAGE,
      'Your role cannot create containers.',
    )
    if (denied) return denied
    const projectId = String(params.projectId)
    const envId = String(params.envId)
    const activeUser = getActiveUserWithPermissions()
    if (
      !activeUser?.scopes.some(
        (s) => s.projectId === projectId && s.environmentIds.includes(envId),
      )
    ) {
      return forbiddenResponse('Environment is outside your RBAC scope.')
    }
    const body = (await request.json()) as {
      name?: string
      description?: string
      focusType?: 'statictext' | 'svg'
    }
    const rawName = body.name?.trim() ?? ''
    const slug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (slug.length < 2) {
      return HttpResponse.json(
        { title: 'Invalid container name', status: 400, detail: 'Name must be at least 2 characters.' },
        { status: 400 },
      )
    }
    const exists = mockDb.containers.some(
      (c) => c.projectId === projectId && (c.name.toLowerCase() === rawName.toLowerCase() || c.slug === slug),
    )
    if (exists) {
      return HttpResponse.json(
        { title: 'Duplicate container', status: 409, detail: `Container "${slug}" already exists.` },
        { status: 409 },
      )
    }
    const slotCycle: Array<'sky' | 'mint' | 'peach' | 'cream'> = ['sky', 'mint', 'peach', 'cream']
    const newContainer = {
      id: `ctr-${slug}-${Date.now().toString(36)}`,
      projectId,
      environmentId: envId,
      slug,
      name: slug,
      description: body.description?.trim() || 'Localized StaticText & SVG container',
      staticTextCount: 0,
      svgCount: 0,
      pendingLqa: 0,
      completionPct: 100,
      segmentBreakdown: { publishedPct: 100, reviewPct: 0, fallbackPct: 0 },
      slotColor: slotCycle[mockDb.containers.length % 4] ?? 'sky',
      focusType: body.focusType ?? 'statictext',
      updatedAt: 'Updated just now',
    }
    mockDb.containers.unshift(newContainer)
    return HttpResponse.json(newContainer, { status: 201 })
  }),

  http.post(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/duplicate`,
    async ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const containerId = String(params.containerId)
      const source = mockDb.containers.find((c) => c.id === containerId)
      if (!source) {
        return HttpResponse.json({ title: 'Container not found', status: 404 }, { status: 404 })
      }
      const body = (await request.json()) as { name?: string; description?: string }
      const rawName = body.name?.trim() || `${source.slug}-copy`
      const slug = rawName
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
      const exists = mockDb.containers.some(
        (c) => c.projectId === projectId && c.slug === slug,
      )
      if (exists) {
        return HttpResponse.json(
          { title: 'Duplicate container', status: 409, detail: `Container "${slug}" already exists.` },
          { status: 409 },
        )
      }

      const jobId = `job-ctr-dup-${Date.now()}`
      mockDb.jobs.set(jobId, {
        jobId,
        title: `Duplicating ${source.slug} → ${slug}`,
        stage: `Copying ${source.staticTextCount} StaticText keys & ${source.svgCount} SVGs...`,
        progress: 22,
        status: 'running',
        ticks: 0,
        invalidateKeys: ['containers'],
        onComplete: () => {
          mockDb.containers.unshift({
            ...source,
            id: `ctr-${slug}-${Date.now().toString(36)}`,
            projectId,
            environmentId: envId,
            slug,
            name: slug,
            description: body.description?.trim() || source.description,
            updatedAt: 'Updated just now',
          })
        },
      })
      return HttpResponse.json({ jobId }, { status: 202 })
    },
  ),

  http.get(`${BASE}/projects/:projectId/envs/:envId/containers/:containerId`, ({ params }) => {
    const projectId = String(params.projectId)
    const envId = String(params.envId)
    const containerId = String(params.containerId)
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const scope = current?.scopes.find((s) => s.projectId === projectId)
    if (!scope || !scope.environmentIds.includes(envId)) {
      return HttpResponse.json(
        { title: 'Forbidden', status: 403, detail: 'Environment is outside your RBAC scope.' },
        { status: 403 },
      )
    }
    const container =
      mockDb.containers.find((c) => c.id === containerId || c.slug === containerId) ??
      mockDb.containers[1]
    if (!container) {
      return HttpResponse.json({ title: 'Container not found', status: 404 }, { status: 404 })
    }
    const isDriveSizing = container.id === 'ctr-drive-sizing'
    const baseTotal = container.staticTextCount
    const publishedCount = isDriveSizing ? Math.max(0, baseTotal - 52) : Math.round(baseTotal * 0.9)
    const needsReviewCount = isDriveSizing ? 34 : container.pendingLqa
    const aiDraftCount = isDriveSizing ? 12 : Math.max(0, Math.round(baseTotal * 0.03))
    const missingChipCount = isDriveSizing ? 6 : Math.max(0, baseTotal - publishedCount - needsReviewCount - aiDraftCount)

    return HttpResponse.json({
      container,
      summary: {
        totalKeys: baseTotal,
        publishedPct: isDriveSizing ? 91.8 : container.completionPct,
        needsReviewCount,
        fallbackCount: isDriveSizing ? 18 : missingChipCount,
        targetLocales: [...mockTargetLocales12],
        filterCounts: {
          all: baseTotal,
          published: publishedCount,
          needs_review: needsReviewCount,
          ai_draft: aiDraftCount,
          missing: missingChipCount,
        },
      },
    })
  }),

  http.get(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/static-text`,
    ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const containerId = String(params.containerId)
      const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const scope = current?.scopes.find((s) => s.projectId === projectId)
      if (!scope || !scope.environmentIds.includes(envId)) {
        return HttpResponse.json(
          { title: 'Forbidden', status: 403, detail: 'Environment is outside your RBAC scope.' },
          { status: 403 },
        )
      }
      const url = new URL(request.url)
      const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()
      const statusFilter = url.searchParams.get('status') ?? 'all'
      const localeFilter = url.searchParams.get('locale') ?? 'all'

      let items = mockDb.staticTextKeys.filter(
        (k) => k.containerId === containerId || (containerId === 'ctr-drive-sizing' && k.containerId === 'ctr-drive-sizing'),
      )
      if (items.length === 0) {
        items = mockDb.staticTextKeys.filter((k) => k.projectId === projectId)
      }

      if (search) {
        items = items.filter(
          (k) =>
            k.keyPath.toLowerCase().includes(search) ||
            k.enUsValue.toLowerCase().includes(search) ||
            Object.values(k.translations).some((t) => t.value.toLowerCase().includes(search)),
        )
      }

      if (statusFilter !== 'all') {
        items = items.filter((k) => {
          const vals =
            localeFilter !== 'all'
              ? k.translations[localeFilter]
                ? [k.translations[localeFilter]]
                : []
              : Object.values(k.translations)
          if (statusFilter === 'missing') {
            return (
              vals.some((t) => t.status === 'missing') ||
              (localeFilter !== 'all' && !k.translations[localeFilter]) ||
              Object.keys(k.translations).length < 4
            )
          }
          if (statusFilter === 'needs_review') {
            return vals.some(
              (t) => t.status === 'needs_review' || t.status === 'outdated' || t.status === 'qa_error',
            )
          }
          return vals.some((t) => t.status === statusFilter)
        })
      }

      return HttpResponse.json({
        items,
        total: items.length,
      })
    },
  ),

  http.post(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/static-text/soft-delete`,
    async ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const containerId = String(params.containerId)
      const body = (await request.json()) as {
        keyIds?: string[]
        reason?: string
        hotfixReason?: string
      }
      const keyIds = body.keyIds ?? []
      const reason = (body.reason ?? '').trim()
      if (!reason) {
        return HttpResponse.json(
          { title: 'Reason required', status: 400, detail: 'A mandatory audit reason is required to soft-delete keys.' },
          { status: 400 },
        )
      }
      if (keyIds.length === 0) {
        return HttpResponse.json(
          { title: 'No keys selected', status: 400, detail: 'Select at least one key.' },
          { status: 400 },
        )
      }

      const deletedKeys: string[] = []
      for (let i = mockDb.staticTextKeys.length - 1; i >= 0; i--) {
        const entry = mockDb.staticTextKeys[i]
        if (entry && keyIds.includes(entry.id)) {
          deletedKeys.push(entry.keyPath)
          mockDb.staticTextKeys.splice(i, 1)
        }
      }

      const ctr = mockDb.containers.find((c) => c.id === containerId)
      if (ctr && deletedKeys.length > 0) {
        ctr.staticTextCount = Math.max(0, ctr.staticTextCount - deletedKeys.length)
        ctr.updatedAt = 'Updated just now'
      }

      const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const env = mockDb.environments.find((e) => e.id === envId)
      const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
      mockDb.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName: currentUser?.name ?? 'System',
        actorEmail: currentUser?.email ?? 'system@in.abb.com',
        action: 'StaticText Soft Delete',
        projectId,
        environmentName: env?.name ?? envId,
        targetKey: deletedKeys.join(', '),
        beforeValue: `${deletedKeys.length} key(s) active`,
        afterValue: `Soft-deleted (${reason})`,
        sha256Hash: auditHash,
        hotfixReason: body.hotfixReason?.trim() || undefined,
      })

      return HttpResponse.json({
        deletedIds: keyIds,
        auditHash,
      })
    },
  ),

  http.post(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/static-text/batch-ai`,
    async ({ params, request }) => {
      const containerId = String(params.containerId)
      const body = (await request.json()) as {
        keyIds?: string[]
        targetLocales?: string[]
        overwriteExisting?: boolean
      }
      const keyIds = body.keyIds ?? []
      const locales = body.targetLocales ?? []
      const ctr = mockDb.containers.find((c) => c.id === containerId)
      const jobId = `job-batch-ai-${Date.now()}`
      mockDb.jobs.set(jobId, {
        jobId,
        title: `Batch AI Translate • ${ctr?.slug ?? containerId}`,
        stage: `Translating ${keyIds.length || ctr?.staticTextCount || 0} keys across ${locales.length} locales...`,
        progress: 18,
        status: 'running',
        ticks: 0,
        invalidateKeys: ['static-text', 'container-workspace'],
        onComplete: () => {
          for (const item of mockDb.staticTextKeys) {
            if (keyIds.length === 0 || keyIds.includes(item.id)) {
              for (const loc of locales) {
                if (body.overwriteExisting || !item.translations[loc] || item.translations[loc].status === 'missing') {
                  item.translations[loc] = {
                    locale: loc,
                    value: item.enUsValue,
                    status: 'ai_draft',
                    lqaConfidence: 94,
                    updatedBy: 'AI Localization',
                    updatedAt: 'just now',
                  }
                }
              }
            }
          }
        },
      })
      return HttpResponse.json({ jobId }, { status: 202 })
    },
  ),

  http.post(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/static-text/export-xlsx`,
    async ({ params, request }) => {
      const containerId = String(params.containerId)
      const body = (await request.json()) as { keyIds?: string[]; locale?: string }
      const ctr = mockDb.containers.find((c) => c.id === containerId)
      const slug = ctr?.slug ?? containerId
      const keys = mockDb.staticTextKeys.filter(
        (k) =>
          (k.containerId === containerId || containerId === 'ctr-drive-sizing') &&
          (!body.keyIds || body.keyIds.length === 0 || body.keyIds.includes(k.id)),
      )
      return HttpResponse.json({
        filename: `${slug}-statictext-export.xlsx`,
        rowCount: keys.length,
        blankTargetsDefault: true,
      })
    },
  ),

  http.get(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/svg-assets`,
    ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const containerId = String(params.containerId)
      const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const scope = current?.scopes.find((s) => s.projectId === projectId)
      if (!scope || !scope.environmentIds.includes(envId)) {
        return HttpResponse.json(
          { title: 'Forbidden', status: 403, detail: 'Environment is outside your RBAC scope.' },
          { status: 403 },
        )
      }

      const url = new URL(request.url)
      const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()
      const filter = url.searchParams.get('filter') ?? 'all'

      let items = mockDb.svgAssets.filter(
        (a) => a.containerId === containerId || a.projectId === projectId,
      )
      if (items.length === 0) {
        items = mockDb.svgAssets
      }

      if (search) {
        items = items.filter(
          (a) =>
            a.keyPath.toLowerCase().includes(search) ||
            (a.title ?? '').toLowerCase().includes(search) ||
            a.sha256.toLowerCase().includes(search),
        )
      }

      if (filter === 'fully_localized') {
        items = items.filter((a) => a.fallbackLocales.length === 0)
      } else if (filter === 'partial_fallback') {
        items = items.filter((a) => a.fallbackLocales.length > 0)
      } else if (filter === 'updated_week') {
        items = items.filter((a) => Boolean(a.updatedThisWeek))
      }

      const ctr =
        mockDb.containers.find((c) => c.id === containerId || c.slug === containerId) ??
        mockDb.containers[2]
      const baseSvgCount = ctr?.svgCount ?? 46
      const isMotorWiring = ctr?.id === 'ctr-motor-wiring'

      return HttpResponse.json({
        items,
        total: items.length,
        summary: {
          totalSvgKeys: baseSvgCount,
          localizedVariants: isMotorWiring ? 388 : baseSvgCount * 8,
          fallbackCount: isMotorWiring ? 164 : baseSvgCount * 3,
          filterCounts: {
            all: baseSvgCount,
            fully_localized: isMotorWiring ? 18 : Math.round(baseSvgCount * 0.4),
            partial_fallback: isMotorWiring ? 28 : Math.round(baseSvgCount * 0.6),
            updated_week: isMotorWiring ? 6 : Math.min(baseSvgCount, 6),
          },
        },
      })
    },
  ),

  http.post(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/svg-assets`,
    async ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const containerId = String(params.containerId)
      const body = (await request.json()) as {
        keyPath?: string
        title?: string
        svgContent?: string
        sha256?: string
        sizeKb?: number
        hotfixReason?: string
      }
      const keyPath = (body.keyPath ?? '').trim()
      const svgContent = (body.svgContent ?? '').trim()
      if (!keyPath || !svgContent.toLowerCase().includes('<svg')) {
        return HttpResponse.json(
          { title: 'Invalid SVG payload', status: 400, detail: 'Valid keyPath and root <svg> element are required.' },
          { status: 400 },
        )
      }

      const newAsset = {
        id: `svg-${Date.now().toString(36)}`,
        projectId,
        environmentId: envId,
        containerId,
        keyPath,
        title: body.title?.trim() || keyPath,
        sizeKb: body.sizeKb ?? Math.max(1, Math.round(svgContent.length / 1024)),
        updatedThisWeek: true,
        sha256: body.sha256 || `sha256-${Date.now().toString(16)}`,
        enUsSvg: svgContent,
        localeSvgs: {},
        localizedLocales: [],
        fallbackLocales: [...mockTargetLocales12],
        updatedAt: 'just now',
      }
      mockDb.svgAssets.unshift(newAsset)

      const ctr = mockDb.containers.find((c) => c.id === containerId || c.slug === containerId)
      if (ctr) {
        ctr.svgCount += 1
        ctr.updatedAt = 'Updated just now'
      }

      const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const env = mockDb.environments.find((e) => e.id === envId)
      mockDb.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName: currentUser?.name ?? 'System',
        actorEmail: currentUser?.email ?? 'system@in.abb.com',
        action: 'SVG Base Asset Uploaded',
        projectId,
        environmentName: env?.name ?? envId,
        targetKey: keyPath,
        beforeValue: 'None',
        afterValue: `SHA-256 ${newAsset.sha256.slice(0, 12)}`,
        sha256Hash: newAsset.sha256,
        hotfixReason: body.hotfixReason?.trim() || undefined,
      })

      return HttpResponse.json(newAsset, { status: 201 })
    },
  ),

  http.post(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/svg-assets/export-zip`,
    ({ params }) => {
      const containerId = String(params.containerId)
      const ctr = mockDb.containers.find((c) => c.id === containerId || c.slug === containerId)
      const slug = ctr?.slug ?? containerId
      return HttpResponse.json({
        filename: `${slug}-svg-assets.zip`,
        fileCount: ctr?.svgCount ?? mockDb.svgAssets.length,
      })
    },
  ),

  http.get(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/static-texts/check-key`,
    ({ params, request }) => {
      const containerId = String(params.containerId)
      const url = new URL(request.url)
      const keyPath = (url.searchParams.get('keyPath') ?? '').trim().toLowerCase()
      const exists = mockDb.staticTextKeys.some(
        (k) =>
          (k.containerId === containerId || containerId === 'ctr-drive-sizing') &&
          k.keyPath.toLowerCase() === keyPath,
      )
      return HttpResponse.json({
        available: keyPath.length >= 3 && !exists,
      })
    },
  ),

  http.get(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/static-texts/:keyId`,
    ({ params }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const keyId = String(params.keyId)
      const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const scope = current?.scopes.find((s) => s.projectId === projectId)
      if (!scope || !scope.environmentIds.includes(envId)) {
        return HttpResponse.json(
          { title: 'Forbidden', status: 403, detail: 'Environment is outside your RBAC scope.' },
          { status: 403 },
        )
      }
      const item =
        mockDb.staticTextKeys.find((k) => k.id === keyId || k.keyPath === keyId) ??
        mockDb.staticTextKeys[0]
      if (!item) {
        return HttpResponse.json({ title: 'Key not found', status: 404 }, { status: 404 })
      }
      const history = mockDb.staticTextHistory[item.id] ?? [
        {
          version: 1,
          timestamp: '2026-12-18 10:00',
          actor: 'Aswin Rajan',
          status: 'published',
          reason: 'Initial en-US base key creation',
          enUsValue: item.enUsValue,
        },
      ]
      return HttpResponse.json({
        key: item,
        targetLocales: [...mockTargetLocales12],
        history,
        forbiddenTerms: mockDb.glossary.filter((g) => g.forbidden).map((g) => g.preferredTranslation),
      })
    },
  ),

  http.post(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/static-texts`,
    async ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const containerId = String(params.containerId)
      const body = (await request.json()) as {
        keyPath?: string
        enUsValue?: string
        translatorNotes?: string
        formatMode?: 'plain' | 'richtext'
        maxLength?: number
        translations?: Record<string, { locale: string; value: string; status: string }>
        sendToLqa?: boolean
        hotfixReason?: string
      }
      const keyPath = (body.keyPath ?? '').trim()
      if (!keyPath || !(body.enUsValue ?? '').trim()) {
        return HttpResponse.json(
          { title: 'Invalid payload', status: 400, detail: 'keyPath and en-US text are required.' },
          { status: 400 },
        )
      }
      const exists = mockDb.staticTextKeys.some(
        (k) => k.containerId === containerId && k.keyPath.toLowerCase() === keyPath.toLowerCase(),
      )
      if (exists) {
        return HttpResponse.json(
          { title: 'Duplicate Key', status: 409, detail: `Key "${keyPath}" already exists.` },
          { status: 409 },
        )
      }

      const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const created = {
        id: `key-${Date.now().toString(36)}`,
        projectId,
        environmentId: envId,
        containerId,
        keyPath,
        enUsValue: body.enUsValue ?? '',
        translatorNotes: body.translatorNotes ?? '',
        formatMode: body.formatMode ?? ('plain' as const),
        maxLength: body.maxLength ?? 75,
        translations: {} as Record<
          string,
          {
            locale: string
            value: string
            status: 'published' | 'approved' | 'ai_draft' | 'needs_review' | 'outdated' | 'qa_error' | 'missing'
            lqaConfidence?: number
            updatedBy: string
            updatedAt: string
          }
        >,
      }
      mockDb.staticTextKeys.unshift(created)

      const ctr = mockDb.containers.find((c) => c.id === containerId)
      if (ctr) {
        ctr.staticTextCount += 1
        ctr.updatedAt = 'Updated just now'
      }

      const env = mockDb.environments.find((e) => e.id === envId)
      const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
      mockDb.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName: currentUser?.name ?? 'System',
        actorEmail: currentUser?.email ?? 'system@in.abb.com',
        action: body.sendToLqa ? 'StaticText Created & Sent to LQA' : 'StaticText Draft Created',
        projectId,
        environmentName: env?.name ?? envId,
        targetKey: keyPath,
        beforeValue: 'None',
        afterValue: created.enUsValue,
        sha256Hash: auditHash,
        hotfixReason: body.hotfixReason?.trim() || undefined,
      })

      return HttpResponse.json({ key: created, auditHash }, { status: 201 })
    },
  ),

  http.put(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/static-texts/:keyId`,
    async ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const keyId = String(params.keyId)
      const body = (await request.json()) as {
        enUsValue?: string
        translatorNotes?: string
        formatMode?: 'plain' | 'richtext'
        maxLength?: number
        translations?: Record<
          string,
          {
            locale: string
            value: string
            status: 'published' | 'approved' | 'ai_draft' | 'needs_review' | 'outdated' | 'qa_error' | 'missing'
            lqaConfidence?: number
          }
        >
        sendToLqa?: boolean
        hotfixReason?: string
      }

      const existing = mockDb.staticTextKeys.find((k) => k.id === keyId || k.keyPath === keyId)
      if (!existing) {
        return HttpResponse.json({ title: 'Key not found', status: 404 }, { status: 404 })
      }

      const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const prevEnUs = existing.enUsValue
      const enUsChanged = body.enUsValue !== undefined && body.enUsValue !== prevEnUs

      if (body.enUsValue !== undefined) existing.enUsValue = body.enUsValue
      if (body.translatorNotes !== undefined) existing.translatorNotes = body.translatorNotes
      if (body.formatMode !== undefined) existing.formatMode = body.formatMode
      if (body.maxLength !== undefined) existing.maxLength = body.maxLength

      if (body.translations) {
        for (const [loc, entry] of Object.entries(body.translations)) {
          existing.translations[loc] = {
            locale: loc,
            value: entry.value,
            status:
              enUsChanged && entry.status === 'published'
                ? 'outdated'
                : body.sendToLqa && entry.value.trim().length > 0 && entry.status !== 'published'
                  ? 'needs_review'
                  : entry.status,
            lqaConfidence: entry.lqaConfidence ?? 96,
            updatedBy: currentUser?.name ?? 'Aswin Rajan',
            updatedAt: 'just now',
          }
        }
      }

      const historyList = (mockDb.staticTextHistory[existing.id] ??= [])
      historyList.unshift({
        version: (historyList[0]?.version ?? 0) + 1,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        actor: currentUser?.name ?? 'Aswin Rajan',
        status: body.sendToLqa ? 'needs_review' : 'approved',
        reason: body.hotfixReason?.trim() || (body.sendToLqa ? 'Sent to LQA Queue' : 'Saved draft'),
        enUsValue: existing.enUsValue,
      })

      const env = mockDb.environments.find((e) => e.id === envId)
      const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
      mockDb.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName: currentUser?.name ?? 'System',
        actorEmail: currentUser?.email ?? 'system@in.abb.com',
        action: body.sendToLqa ? 'StaticText Saved & Sent to LQA' : 'StaticText Draft Saved',
        projectId,
        environmentName: env?.name ?? envId,
        targetKey: existing.keyPath,
        beforeValue: prevEnUs,
        afterValue: existing.enUsValue,
        sha256Hash: auditHash,
        hotfixReason: body.hotfixReason?.trim() || undefined,
      })

      return HttpResponse.json({ key: existing, auditHash })
    },
  ),

  http.get(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/svgs/:keyId`,
    ({ params }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const keyId = String(params.keyId)
      const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const scope = current?.scopes.find((s) => s.projectId === projectId)
      if (!scope || !scope.environmentIds.includes(envId)) {
        return HttpResponse.json(
          { title: 'Forbidden', status: 403, detail: 'Environment is outside your RBAC scope.' },
          { status: 403 },
        )
      }
      const asset =
        mockDb.svgAssets.find((a) => a.id === keyId || a.keyPath === keyId) ??
        mockDb.svgAssets[0]
      if (!asset) {
        return HttpResponse.json({ title: 'SVG key not found', status: 404 }, { status: 404 })
      }
      const localeMeta: Record<string, { sizeKb: number; uploadedBy: string; updatedAt: string }> = {
        'de-DE': { sizeKb: 14.2, uploadedBy: 'Fyodor Dostoevsky', updatedAt: '2h ago' },
        'fr-FR': { sizeKb: 14.8, uploadedBy: 'Marcus Vance', updatedAt: '5h ago' },
      }
      for (const loc of asset.localizedLocales) {
        if (!localeMeta[loc]) {
          localeMeta[loc] = { sizeKb: 14.0, uploadedBy: 'Fyodor Dostoevsky', updatedAt: asset.updatedAt }
        }
      }
      return HttpResponse.json({
        asset,
        targetLocales: [...mockTargetLocales12],
        localeMeta,
      })
    },
  ),

  http.put(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/svgs/:keyId/base`,
    async ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const keyId = String(params.keyId)
      const body = (await request.json()) as {
        title?: string
        svgContent?: string
        sha256?: string
        sizeKb?: number
        hotfixReason?: string
      }
      const asset =
        mockDb.svgAssets.find((a) => a.id === keyId || a.keyPath === keyId) ??
        mockDb.svgAssets[0]
      if (!asset) {
        return HttpResponse.json({ title: 'SVG key not found', status: 404 }, { status: 404 })
      }
      if (body.title !== undefined) asset.title = body.title
      if (body.svgContent) {
        // Source-Edit Protection: replacing en-US NEVER overwrites localized target SVGs!
        asset.enUsSvg = body.svgContent
      }
      if (body.sha256) asset.sha256 = body.sha256
      if (body.sizeKb !== undefined) asset.sizeKb = body.sizeKb
      asset.updatedAt = 'just now'

      const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const env = mockDb.environments.find((e) => e.id === envId)
      const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
      mockDb.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName: currentUser?.name ?? 'System',
        actorEmail: currentUser?.email ?? 'system@in.abb.com',
        action: 'SVG Base Replaced (Targets Protected)',
        projectId,
        environmentName: env?.name ?? envId,
        targetKey: asset.keyPath,
        beforeValue: 'en-US base SVG',
        afterValue: `SHA-256 ${asset.sha256.slice(0, 12)}`,
        sha256Hash: auditHash,
        hotfixReason: body.hotfixReason?.trim() || undefined,
      })

      return HttpResponse.json({ asset, auditHash })
    },
  ),

  http.put(
    `${BASE}/projects/:projectId/envs/:envId/containers/:containerId/svgs/:keyId/locales/:locale`,
    async ({ params, request }) => {
      const projectId = String(params.projectId)
      const envId = String(params.envId)
      const keyId = String(params.keyId)
      const locale = String(params.locale)
      const body = (await request.json()) as {
        svgContent?: string
        sha256?: string
        sizeKb?: number
        hotfixReason?: string
      }
      const asset =
        mockDb.svgAssets.find((a) => a.id === keyId || a.keyPath === keyId) ??
        mockDb.svgAssets[0]
      if (!asset) {
        return HttpResponse.json({ title: 'SVG key not found', status: 404 }, { status: 404 })
      }
      if (!body.svgContent || !body.svgContent.toLowerCase().includes('<svg')) {
        return HttpResponse.json(
          { title: 'Invalid SVG', status: 400, detail: 'Valid <svg> markup required.' },
          { status: 400 },
        )
      }
      asset.localeSvgs ??= {}
      asset.localeSvgs[locale] = body.svgContent
      if (!asset.localizedLocales.includes(locale)) {
        asset.localizedLocales.push(locale)
      }
      asset.fallbackLocales = asset.fallbackLocales.filter((l) => l !== locale)
      asset.updatedAt = 'just now'

      const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const env = mockDb.environments.find((e) => e.id === envId)
      const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
      mockDb.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorName: currentUser?.name ?? 'System',
        actorEmail: currentUser?.email ?? 'system@in.abb.com',
        action: `SVG Locale Uploaded (${locale})`,
        projectId,
        environmentName: env?.name ?? envId,
        targetKey: `${asset.keyPath} [${locale}]`,
        beforeValue: 'en-US fallback',
        afterValue: `SHA-256 ${(body.sha256 ?? asset.sha256).slice(0, 12)}`,
        sha256Hash: auditHash,
        hotfixReason: body.hotfixReason?.trim() || undefined,
      })

      return HttpResponse.json({ asset, auditHash })
    },
  ),

  http.get(`${BASE}/lqa/queue`, ({ request }) => {
    const current = getActiveUserWithPermissions()
    if (!current) {
      return HttpResponse.json({ title: 'Unauthorized', status: 401 }, { status: 401 })
    }
    if (!current.permissions.includes(Permission.LQA_REVIEW)) {
      return forbiddenResponse('Your role does not have access to the LQA Review Queue.')
    }
    const scopedItems = mockDb.lqaQueueItems.filter((item) =>
      current.scopes.some(
        (s) =>
          s.projectId === item.projectId && s.environmentIds.includes(item.environmentId),
      ),
    )

    const url = new URL(request.url)
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()
    const filter = url.searchParams.get('filter') ?? 'all'
    const projectId = url.searchParams.get('projectId') ?? 'all'
    const locale = url.searchParams.get('locale') ?? 'all'
    const sort = url.searchParams.get('sort') ?? 'lowest_confidence'

    let items = [...scopedItems]
    if (search) {
      items = items.filter(
        (i) =>
          i.keyPath.toLowerCase().includes(search) ||
          i.sourceText.toLowerCase().includes(search) ||
          i.targetText.toLowerCase().includes(search),
      )
    }
    if (projectId !== 'all') {
      items = items.filter((i) => i.projectId === projectId)
    }
    if (locale !== 'all') {
      items = items.filter((i) => i.locale === locale)
    }
    if (filter !== 'all') {
      items = items.filter((i) => i.category === filter)
    }

    if (sort === 'lowest_confidence') {
      items.sort((a, b) => a.confidence - b.confidence)
    } else if (sort === 'highest_confidence') {
      items.sort((a, b) => b.confidence - a.confidence)
    }

    const blockingErrorCount = scopedItems.filter((item) =>
      runDeterministicRuleQa({
        sourceText: item.sourceText,
        targetText: item.targetText,
        maxLength: item.maxLength,
      }).some((v) => v.severity === 'error'),
    ).length
    const passingCount = scopedItems.length - blockingErrorCount
    const avgConfidence =
      scopedItems.length > 0
        ? Number(
            (
              scopedItems.reduce((acc, cur) => acc + cur.confidence, 0) / scopedItems.length
            ).toFixed(1),
          )
        : 100

    const scopeNames = current.scopes
      .map((s) => mockDb.projects.find((p) => p.id === s.projectId)?.name ?? s.projectId)
      .join(', ')

    return HttpResponse.json({
      items,
      summary: {
        pendingCount: scopedItems.length,
        blockingErrorCount,
        passingCount,
        avgConfidence,
        approvedToday: mockDb.lqaApprovedToday,
        scopeSummary: scopeNames || 'Assigned Scopes',
        filterCounts: {
          all: scopedItems.length,
          qa_error: scopedItems.filter((i) => i.category === 'qa_error').length,
          ai_draft: scopedItems.filter((i) => i.category === 'ai_draft').length,
          outdated: scopedItems.filter((i) => i.category === 'outdated').length,
        },
      },
    })
  }),

  http.put(`${BASE}/lqa/queue/:itemId`, async ({ params, request }) => {
    const denied = requireMswPermission(
      Permission.LQA_REVIEW,
      'Your role cannot modify LQA queue items.',
    )
    if (denied) return denied
    const itemId = String(params.itemId)
    const body = (await request.json()) as { targetText?: string }
    const item = mockDb.lqaQueueItems.find((i) => i.id === itemId)
    if (!item) {
      return HttpResponse.json({ title: 'Item not found', status: 404 }, { status: 404 })
    }
    if (body.targetText !== undefined) {
      item.targetText = body.targetText
      item.updatedAt = 'just now'
      const errors = runDeterministicRuleQa({
        sourceText: item.sourceText,
        targetText: item.targetText,
        maxLength: item.maxLength,
      }).filter((v) => v.severity === 'error')
      if (errors.length === 0 && item.category === 'qa_error') {
        item.category = 'ai_draft'
        item.confidence = Math.max(item.confidence, 92)
      }
    }
    return HttpResponse.json({ item })
  }),

  http.post(`${BASE}/lqa/queue/:itemId/approve`, async ({ params, request }) => {
    const denied = requireMswPermission(
      Permission.LQA_APPROVE,
      'Only Reviewers, Managers, or Admins can approve LQA items.',
    )
    if (denied) return denied
    const itemId = String(params.itemId)
    const body = (await request.json().catch(() => ({}))) as { targetText?: string }
    const idx = mockDb.lqaQueueItems.findIndex((i) => i.id === itemId)
    if (idx === -1) {
      return HttpResponse.json({ title: 'Item not found', status: 404 }, { status: 404 })
    }
    const item = mockDb.lqaQueueItems[idx]!
    if (body.targetText !== undefined) {
      item.targetText = body.targetText
    }
    const errors = runDeterministicRuleQa({
      sourceText: item.sourceText,
      targetText: item.targetText,
      maxLength: item.maxLength,
    }).filter((v) => v.severity === 'error')
    if (errors.length > 0) {
      return HttpResponse.json(
        { title: 'Blocking Rule QA errors', status: 409, detail: errors[0]?.message },
        { status: 409 },
      )
    }

    mockDb.lqaQueueItems.splice(idx, 1)
    mockDb.lqaApprovedToday += 1

    const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorName: currentUser?.name ?? 'System',
      actorEmail: currentUser?.email ?? 'system@in.abb.com',
      action: 'LQA Segment Approved & Indexed to TM',
      projectId: item.projectId,
      environmentName: item.environmentName,
      targetKey: `${item.keyPath} [${item.locale}]`,
      beforeValue: item.category,
      afterValue: 'approved',
      sha256Hash: auditHash,
    })

    return HttpResponse.json({ approvedId: itemId, auditHash })
  }),

  http.post(`${BASE}/lqa/queue/:itemId/reject`, async ({ params, request }) => {
    const denied = requireMswPermission(
      Permission.LQA_APPROVE,
      'Only Reviewers, Managers, or Admins can reject LQA items.',
    )
    if (denied) return denied
    const itemId = String(params.itemId)
    const body = (await request.json()) as { reason?: string }
    const reason = (body.reason ?? '').trim()
    if (!reason) {
      return HttpResponse.json(
        { title: 'Reason required', status: 400, detail: 'Rejection reason is required.' },
        { status: 400 },
      )
    }
    const idx = mockDb.lqaQueueItems.findIndex((i) => i.id === itemId)
    if (idx === -1) {
      return HttpResponse.json({ title: 'Item not found', status: 404 }, { status: 404 })
    }
    const item = mockDb.lqaQueueItems[idx]!
    mockDb.lqaQueueItems.splice(idx, 1)

    const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorName: currentUser?.name ?? 'System',
      actorEmail: currentUser?.email ?? 'system@in.abb.com',
      action: 'LQA Segment Rejected & Flagged',
      projectId: item.projectId,
      environmentName: item.environmentName,
      targetKey: `${item.keyPath} [${item.locale}]`,
      beforeValue: item.targetText,
      afterValue: `Rejected: ${reason}`,
      sha256Hash: auditHash,
    })

    return HttpResponse.json({ rejectedId: itemId, auditHash })
  }),

  http.post(`${BASE}/lqa/queue/approve-passing`, () => {
    const denied = requireMswPermission(
      Permission.LQA_APPROVE,
      'Only Reviewers, Managers, or Admins can approve LQA items.',
    )
    if (denied) return denied
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    if (!current) {
      return HttpResponse.json({ title: 'Unauthorized', status: 401 }, { status: 401 })
    }
    const approvedIds: string[] = []
    for (let i = mockDb.lqaQueueItems.length - 1; i >= 0; i--) {
      const item = mockDb.lqaQueueItems[i]!
      const inScope = current.scopes.some(
        (s) =>
          s.projectId === item.projectId && s.environmentIds.includes(item.environmentId),
      )
      if (!inScope) continue
      const hasBlockingError = runDeterministicRuleQa({
        sourceText: item.sourceText,
        targetText: item.targetText,
        maxLength: item.maxLength,
      }).some((v) => v.severity === 'error')
      if (!hasBlockingError) {
        approvedIds.push(item.id)
        mockDb.lqaQueueItems.splice(i, 1)
      }
    }
    mockDb.lqaApprovedToday += approvedIds.length
    return HttpResponse.json({
      approvedIds,
      approvedCount: approvedIds.length,
    })
  }),

  http.get(`${BASE}/language-hub/glossary`, ({ request }) => {
    const url = new URL(request.url)
    const projectId = url.searchParams.get('projectId') ?? 'proj-zelda'
    const filter = url.searchParams.get('filter') ?? 'all'
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()

    let items = mockDb.glossary.filter(
      (g) => g.scope === 'global' || g.scope === projectId,
    )

    if (filter === 'global') {
      items = items.filter((g) => g.scope === 'global')
    } else if (filter === 'override') {
      items = items.filter((g) => g.scope === projectId)
    } else if (filter === 'non_translatable') {
      items = items.filter((g) => g.ruleType === 'non_translatable')
    } else if (filter === 'forbidden') {
      items = items.filter((g) => g.ruleType === 'forbidden' || g.forbidden)
    }

    if (search) {
      items = items.filter(
        (g) =>
          g.term.toLowerCase().includes(search) ||
          g.preferredTranslation.toLowerCase().includes(search) ||
          Object.values(g.equivalents).some((v) => v.toLowerCase().includes(search)),
      )
    }

    const overrideTerms = new Set(
      mockDb.glossary
        .filter((g) => g.scope === projectId && g.enabled)
        .map((g) => g.term.toLowerCase()),
    )

    const enriched = items.map((g) => ({
      ...g,
      overriddenByProject: g.scope === 'global' && overrideTerms.has(g.term.toLowerCase()),
    }))

    return HttpResponse.json({
      items: enriched,
      summary: {
        totalGlossaryTerms: 1420 + Math.max(0, mockDb.glossary.length - 8),
        totalTmPairs: 8940 + Math.max(0, mockDb.translationMemory.length - 4),
      },
    })
  }),

  http.post(`${BASE}/language-hub/glossary`, async ({ request }) => {
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const body = (await request.json()) as {
      term?: string
      ruleType?: 'non_translatable' | 'protected_symbol' | 'approved_equivalent' | 'forbidden'
      scope?: 'global' | 'proj-zelda' | 'proj-goselect' | 'proj-servo'
      preferredTranslation?: string
      equivalents?: Record<string, string>
      domain?: string
    }
    if (body.scope === 'global' && current?.roleName !== 'Admin') {
      return HttpResponse.json(
        {
          title: 'Admin Required',
          status: 403,
          detail: 'Only Admins can create or edit Global Corporate Base terms.',
        },
        { status: 403 },
      )
    }
    const projName =
      body.scope === 'global'
        ? 'Global Corporate Base'
        : `${mockDb.projects.find((p) => p.id === body.scope)?.name ?? 'Project'} Override`
    const created = {
      id: `gl-${Date.now().toString(36)}`,
      term: (body.term ?? '').trim(),
      targetLocale: 'ALL',
      preferredTranslation: (body.preferredTranslation ?? '').trim(),
      forbidden: body.ruleType === 'forbidden',
      domain: body.domain ?? 'General',
      ruleType: body.ruleType ?? 'approved_equivalent',
      scope: body.scope ?? 'proj-zelda',
      scopeLabel: projName,
      equivalents: body.equivalents ?? { 'de-DE': (body.preferredTranslation ?? '').trim() },
      usageCount: 0,
      enabled: true,
    }
    mockDb.glossary.unshift(created)
    return HttpResponse.json({ ...created, overriddenByProject: false }, { status: 201 })
  }),

  http.put(`${BASE}/language-hub/glossary/:termId`, async ({ params, request }) => {
    const termId = String(params.termId)
    const current = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const existing = mockDb.glossary.find((g) => g.id === termId)
    if (!existing) {
      return HttpResponse.json({ title: 'Term not found', status: 404 }, { status: 404 })
    }
    if (existing.scope === 'global' && current?.roleName !== 'Admin') {
      return HttpResponse.json(
        {
          title: 'Admin Required',
          status: 403,
          detail: 'Only Admins can modify Global Corporate Base terms.',
        },
        { status: 403 },
      )
    }
    const body = (await request.json()) as {
      enabled?: boolean
      preferredTranslation?: string
      equivalents?: Record<string, string>
    }
    if (body.enabled !== undefined) existing.enabled = body.enabled
    if (body.preferredTranslation !== undefined) {
      existing.preferredTranslation = body.preferredTranslation
    }
    if (body.equivalents !== undefined) existing.equivalents = body.equivalents
    return HttpResponse.json({ ...existing, overriddenByProject: false })
  }),

  http.get(`${BASE}/language-hub/tm`, ({ request }) => {
    const url = new URL(request.url)
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()
    const projectId = url.searchParams.get('projectId') ?? 'all'
    let items = mockDb.translationMemory
    if (projectId !== 'all') {
      items = items.filter((t) => t.scope === 'global' || t.scope === projectId)
    }
    if (search) {
      items = items.filter(
        (t) =>
          t.sourceText.toLowerCase().includes(search) ||
          t.targetText.toLowerCase().includes(search) ||
          t.targetLocale.toLowerCase().includes(search),
      )
    }
    return HttpResponse.json({ items })
  }),

  http.post(`${BASE}/ai/translate/batch`, async ({ request }) => {
    const body = (await request.json()) as {
      projectId?: string
      envId?: string
      containerId?: string
      keyIds?: string[]
      targetLocales?: string[]
      tone?: string
      overwriteExisting?: boolean
    }
    const projectId = body.projectId ?? 'proj-zelda'
    const envId = body.envId ?? 'env-zelda-stage'
    const containerId = body.containerId ?? 'ctr-drive-sizing'
    const keyIds = body.keyIds ?? []
    const locales = body.targetLocales ?? []
    const ctr = mockDb.containers.find((c) => c.id === containerId || c.slug === containerId)
    const proj = mockDb.projects.find((p) => p.id === projectId)
    const env = mockDb.environments.find((e) => e.id === envId)

    const jobId = `job-batch-ai-${Date.now()}`
    mockDb.jobs.set(jobId, {
      jobId,
      title: `Batch AI Translation • ${ctr?.slug ?? containerId}`,
      stage: `Translating ${keyIds.length || ctr?.staticTextCount || 1} keys across ${locales.length} locales (${body.tone ?? 'technical'})...`,
      progress: 18,
      status: 'running',
      ticks: 0,
      invalidateKeys: ['lqa-queue', 'static-text', 'container-workspace'],
      onComplete: () => {
        const targetKeys =
          keyIds.length > 0
            ? mockDb.staticTextKeys.filter((k) => keyIds.includes(k.id))
            : mockDb.staticTextKeys.slice(0, 2)
        for (const key of targetKeys) {
          for (const loc of locales) {
            if (body.overwriteExisting || !key.translations[loc] || key.translations[loc].status === 'missing') {
              key.translations[loc] = {
                locale: loc,
                value: key.enUsValue,
                status: 'ai_draft',
                lqaConfidence: 94,
                updatedBy: 'AI Localization',
                updatedAt: 'just now',
              }
              mockDb.lqaQueueItems.unshift({
                id: `lqa-ai-${key.id}-${loc}-${Date.now().toString(36)}`,
                projectId,
                projectName: proj?.name ?? 'Zelda',
                projectSlot: proj?.slotColor ?? 'sky',
                environmentId: envId,
                environmentName: env?.name ?? 'stage',
                containerId,
                containerSlug: ctr?.slug ?? containerId,
                keyPath: key.keyPath,
                locale: loc,
                category: 'ai_draft',
                confidence: 94,
                sourceText: key.enUsValue,
                targetText: key.enUsValue,
                maxLength: key.maxLength,
                updatedAt: 'just now',
              })
            }
          }
        }
      },
    })
    return HttpResponse.json({ jobId }, { status: 202 })
  }),

  http.get(`${BASE}/containers`, ({ request }) => {
    const url = new URL(request.url)
    const projectId = url.searchParams.get('projectId')
    const items = projectId
      ? mockDb.containers.filter((c) => c.projectId === projectId)
      : mockDb.containers
    return HttpResponse.json(items)
  }),

  http.get(`${BASE}/notifications`, () => {
    return HttpResponse.json(mockDb.notifications)
  }),

  http.post(`${BASE}/notifications/read-all`, () => {
    for (const n of mockDb.notifications) {
      n.unread = false
    }
    return HttpResponse.json({ ok: true })
  }),

  // Async Jobs (Clone / Duplicate / Batch AI)
  http.post(`${BASE}/jobs/demo`, async ({ request }) => {
    const body = (await request.json()) as { title?: string }
    const jobId = `job-${Date.now()}`
    mockDb.jobs.set(jobId, {
      jobId,
      title: body.title ?? 'Batch AI Translation',
      stage: 'Initializing symbol lock & glossary rules...',
      progress: 12,
      status: 'running',
      ticks: 0,
      invalidateKeys: ['projects', 'environments'],
    })
    return HttpResponse.json({ jobId }, { status: 202 })
  }),

  http.get(`${BASE}/jobs/:jobId`, ({ params }) => {
    const jobId = String(params.jobId)
    const job = mockDb.jobs.get(jobId)
    if (!job) {
      return HttpResponse.json({ title: 'Job not found', status: 404 }, { status: 404 })
    }
    job.ticks += 1
    if (job.ticks === 1) {
      job.progress = 48
      job.stage = 'Translating 24 target locales with λ, π, Ω protection...'
    } else if (job.ticks === 2) {
      job.progress = 82
      job.stage = 'Running deterministic Rule QA verification...'
    } else if (job.ticks >= 3) {
      if (job.status !== 'completed') {
        job.onComplete?.()
        job.onComplete = undefined
      }
      job.progress = 100
      job.stage = 'Completed with 0 Rule QA violations'
      job.status = 'completed'
    }
    return HttpResponse.json({
      jobId: job.jobId,
      title: job.title,
      stage: job.stage,
      progress: job.progress,
      status: job.status,
      invalidateKeys: job.invalidateKeys,
    })
  }),

  // Smart Excel Import (Screen 10A)
  http.post(`${BASE}/excel-import/validate`, async ({ request }) => {
    const denied = requireMswPermission(
      Permission.EXCEL_IMPORT,
      'Your role does not have permission to import Excel files.',
    )
    if (denied) return denied
    const body = (await request.json()) as {
      projectId?: string
      environmentId?: string
      containerId?: string
      fileName?: string
      fileSizeBytes?: number
      hasEnUsColumn?: boolean
      hasDuplicateKeys?: boolean
      totalRows?: number
    }

    const fileName = body.fileName?.trim() || 'drive-sizing-wizard_q4_update.xlsx'
    const fileSizeBytes = body.fileSizeBytes ?? 1_468_006

    if (fileSizeBytes > 25 * 1024 * 1024) {
      return HttpResponse.json(
        {
          title: 'File too large',
          status: 400,
          detail: 'Spreadsheet exceeds the 25 MB maximum upload limit. Split into smaller containers and retry.',
        },
        { status: 400 },
      )
    }

    if (body.hasEnUsColumn === false) {
      return HttpResponse.json(
        {
          title: 'Missing mandatory en_US column',
          status: 400,
          detail: 'Mandatory en_US source column is missing. Download the Container Sample (.xlsx) to preserve the required header schema.',
        },
        { status: 400 },
      )
    }

    if (body.hasDuplicateKeys === true) {
      return HttpResponse.json(
        {
          title: 'Duplicate key IDs detected',
          status: 400,
          detail: 'Duplicate dot-notation Key IDs found in spreadsheet (wizard.torque.formula_hint). Each row must have a unique Key.',
        },
        { status: 400 },
      )
    }

    const sizeMb = (fileSizeBytes / (1024 * 1024)).toFixed(1)
    return HttpResponse.json({
      sessionId: `imp-${Date.now()}`,
      fileName,
      fileSizeLabel: `${sizeMb} MB`,
      totalRows: body.totalRows ?? 526,
      enUsVerified: true,
      breakdown: {
        newKeys: 14,
        identicalSkipped: 508,
        modifiedConflicts: 4,
        deletedCount: 0,
      },
      estimatedCharsPerSegment: 70,
      conflicts: [
        {
          id: 'conf-1',
          keyPath: 'wizard.torque.formula_hint',
          locale: 'de-DE',
          beforeLabel: 'DB Primary v5',
          afterLabel: 'Incoming Row #48',
          existingValue: 'Rotorfluss λ = 2π · {inertia} im Assistenten berechnen.',
          incomingValue: 'Rotorfluss λ = 2π · {inertia} vor Antriebsauslegung berechnen.',
          maxLength: 75,
          symbolsVerified: ['λ', '2π', '{inertia}'],
          defaultDecision: 'overwrite',
        },
        {
          id: 'conf-2',
          keyPath: 'checkout.billing.tax_notice',
          locale: 'es-ES',
          beforeLabel: 'DB Primary v3',
          afterLabel: 'Incoming Row #112',
          existingValue: 'Los impuestos industriales se calculan según la región de envío.',
          incomingValue:
            'Los impuestos industriales y aranceles locales se calculan según la región de envío.',
          maxLength: 80,
          symbolsVerified: [],
          defaultDecision: 'pending',
        },
        {
          id: 'conf-3',
          keyPath: 'wizard.safety.lockout_banner',
          locale: 'fr-FR',
          beforeLabel: 'DB Primary v2',
          afterLabel: 'Incoming Row #204',
          existingValue: 'Couper l’alimentation avant maintenance.',
          incomingValue: 'Consigner l’alimentation électrique avant maintenance.',
          maxLength: 80,
          symbolsVerified: [],
          defaultDecision: 'overwrite',
        },
        {
          id: 'conf-4',
          keyPath: 'wizard.motor.voltage_label',
          locale: 'ja-JP',
          beforeLabel: 'DB Primary v4',
          afterLabel: 'Incoming Row #319',
          existingValue: '定格電圧 ({unit})',
          incomingValue: '公称定格電圧 ({unit})',
          maxLength: 40,
          symbolsVerified: ['{unit}'],
          defaultDecision: 'pending',
        },
      ],
    })
  }),

  http.post(`${BASE}/excel-import/dry-run`, async ({ request }) => {
    const denied = requireMswPermission(
      Permission.EXCEL_IMPORT,
      'Your role does not have permission to import Excel files.',
    )
    if (denied) return denied
    const body = (await request.json()) as {
      sessionId?: string
      projectId?: string
      environmentId?: string
      containerId?: string
      aiAutoTranslate?: boolean
      selectedLocales?: string[]
    }

    if (!body.sessionId) {
      return HttpResponse.json(
        {
          title: 'No spreadsheet loaded',
          status: 400,
          detail: 'Upload a spreadsheet or load the sample Q4 update before running Dry Run validation.',
        },
        { status: 400 },
      )
    }

    return HttpResponse.json({
      valid: true,
      summary:
        '14 new StaticText keys valid • 508 identical skipped • 4 conflicts queued for Step 2 • 0 deleted',
      warningsCount: 4,
    })
  }),

  http.post(`${BASE}/excel-import/commit`, async ({ request }) => {
    const denied = requireMswPermission(
      Permission.EXCEL_IMPORT,
      'Your role does not have permission to import Excel files.',
    )
    if (denied) return denied
    const body = (await request.json()) as {
      sessionId?: string
      projectId?: string
      environmentId?: string
      containerId?: string
      resolutions?: Array<{
        id: string
        keyPath: string
        locale: string
        decision: 'keep_db' | 'overwrite'
        incomingValue: string
      }>
      aiAutoTranslate?: boolean
      selectedLocales?: string[]
      hotfixReason?: string
    }

    const projectId = body.projectId || 'proj-zelda'
    const environmentId = body.environmentId || 'env-zelda-stage'
    const containerId = body.containerId || 'ctr-drive-sizing'

    const targetEnv = mockDb.environments.find((e) => e.id === environmentId)
    if (targetEnv?.isActiveProduction && (!body.hotfixReason || body.hotfixReason.trim().length < 5)) {
      return HttpResponse.json(
        {
          title: 'Hotfix Reason Required',
          status: 400,
          detail: 'Importing directly into Active Production requires a hotfix reason (min 5 characters).',
        },
        { status: 400 },
      )
    }

    const resolutions = body.resolutions ?? []
    let overwrittenCount = 0
    let keptDbCount = 0

    for (const res of resolutions) {
      if (res.decision === 'overwrite') {
        overwrittenCount += 1
        const existingKey =
          mockDb.staticTextKeys.find(
            (k) =>
              k.projectId === projectId &&
              k.environmentId === environmentId &&
              k.containerId === containerId &&
              k.keyPath === res.keyPath,
          ) ??
          mockDb.staticTextKeys.find(
            (k) =>
              k.projectId === projectId &&
              k.environmentId === environmentId &&
              k.keyPath === res.keyPath,
          ) ??
          mockDb.staticTextKeys.find(
            (k) => k.projectId === projectId && k.keyPath === res.keyPath,
          )
        if (existingKey) {
          existingKey.translations[res.locale] = {
            locale: res.locale,
            value: res.incomingValue,
            status: 'needs_review',
            updatedBy: mockDb.currentUserEmail || 'aswin.rajan@in.abb.com',
            updatedAt: 'Just now',
          }
        }
      } else {
        keptDbCount += 1
      }
    }

    // Additive insert of new keys without duplicating existing ones or deleting omitted keys
    const newKeysToAdd = Array.from({ length: 14 }, (_, idx) => ({
      keyPath: `wizard.q4_import.key_${idx + 1}`,
      enUsValue: `Q4 Drive Sizing Parameter #${idx + 1}`,
    }))

    let insertedCount = 0
    for (const item of newKeysToAdd) {
      const exists = mockDb.staticTextKeys.some(
        (k) =>
          k.projectId === projectId &&
          k.environmentId === environmentId &&
          k.containerId === containerId &&
          k.keyPath === item.keyPath,
      )
      if (!exists) {
        insertedCount += 1
        mockDb.staticTextKeys.push({
          id: `key-imp-${Date.now()}-${insertedCount}`,
          projectId,
          environmentId,
          containerId,
          keyPath: item.keyPath,
          enUsValue: item.enUsValue,
          formatMode: 'plain',
          maxLength: 80,
          translations: {},
        })
      }
    }

    const targetContainer = mockDb.containers.find((c) => c.id === containerId)
    if (targetContainer) {
      targetContainer.staticTextCount += insertedCount
      targetContainer.updatedAt = 'Just now'
    }

    const batchId = `IMP-2026-Q4-${String(Date.now()).slice(-4)}`
    const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: 'Just now',
      actorName: actor?.name ?? 'Aswin Rajan',
      actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
      action: 'excel.import_commit',
      projectId,
      environmentName: targetEnv?.name ?? 'stage',
      targetKey: `${targetContainer?.slug ?? containerId} (${batchId})`,
      beforeValue: '508 unchanged • 0 deleted',
      afterValue: `+14 inserted • ${overwrittenCount} overwritten • ${keptDbCount} kept DB`,
      sha256Hash: `sha256:${batchId.toLowerCase()}-9f4e2a1c`,
      hotfixReason: body.hotfixReason?.trim() || undefined,
    })

    let aiJobId: string | undefined
    if (body.aiAutoTranslate && (body.selectedLocales?.length ?? 0) > 0) {
      aiJobId = `job-excel-ai-${Date.now()}`
      mockDb.jobs.set(aiJobId, {
        jobId: aiJobId,
        title: `Excel Import AI Drafts (${body.selectedLocales!.length} locales)`,
        stage: 'Translating 14 new keys with λ, π, Ω protection...',
        progress: 18,
        status: 'running',
        ticks: 0,
        invalidateKeys: ['containers', 'static-texts'],
      })
    }

    return HttpResponse.json({
      batchId,
      insertedCount: 14,
      skippedCount: 508,
      overwrittenCount,
      keptDbCount,
      deletedCount: 0,
      aiJobId,
      aiQueuedSegments: body.aiAutoTranslate ? 14 * (body.selectedLocales?.length ?? 0) : 0,
    })
  }),

  // Screen 11 — Live Alias REST Delivery API
  http.get(
    `${BASE}/delivery/projects/:projectSlug/env/production/containers/:containerSlug`,
    ({ params, request }) => {
      const url = new URL(request.url)
      const locale = url.searchParams.get('locale') ?? 'ja-JP'
      const format = (url.searchParams.get('format') ?? 'detailed') as 'detailed' | 'flat'
      const include = (url.searchParams.get('include') ?? 'all') as 'all' | 'statictext' | 'svgs'
      const simulate304 =
        url.searchParams.get('etag304') === 'true' ||
        request.headers.get('If-None-Match') === '"W/zelda-prod-v2-1964"'

      if (simulate304) {
        return new HttpResponse(null, {
          status: 304,
          headers: {
            ETag: '"W/zelda-prod-v2-1964"',
            'Cache-Control': 'public, max-age=60',
          },
        })
      }

      const projectSlug = String(params.projectSlug)
      const containerSlug = String(params.containerSlug)
      const project =
        mockDb.projects.find((p) => p.slug === projectSlug || p.id === projectSlug) ??
        mockDb.projects[0]!
      const container =
        mockDb.containers.find(
          (c) =>
            c.projectId === project.id &&
            (c.slug === containerSlug || c.id === containerSlug),
        ) ?? mockDb.containers.find((c) => c.projectId === project.id)!

      const containerKeys = mockDb.staticTextKeys.filter(
        (k) => k.projectId === project.id && k.containerId === container.id,
      )
      const keysToRender =
        containerKeys.length > 0
          ? containerKeys
          : mockDb.staticTextKeys.filter((k) => k.projectId === project.id).slice(0, 6)

      const containerSvgs = mockDb.svgAssets.filter(
        (s) => s.projectId === project.id && s.containerId === container.id,
      )
      const svgsToRender =
        containerSvgs.length > 0
          ? containerSvgs
          : mockDb.svgAssets.filter((s) => s.projectId === project.id).slice(0, 4)

      let fallbackCount = 0

      const staticTextPayload: Record<string, unknown> = {}
      if (include === 'all' || include === 'statictext') {
        for (const key of keysToRender) {
          const entry = locale === 'en-US' ? undefined : key.translations[locale]
          const hasTranslation = Boolean(entry && entry.value.trim() && entry.status !== 'missing')
          const isFallback = locale !== 'en-US' && !hasTranslation
          if (isFallback) fallbackCount += 1

          const resolvedValue = hasTranslation ? entry!.value : key.enUsValue
          const resolvedLocale = hasTranslation ? locale : 'en-US'

          if (format === 'flat') {
            staticTextPayload[key.keyPath] = resolvedValue
          } else {
            staticTextPayload[key.keyPath] = {
              value: resolvedValue,
              resolvedLocale,
              fallback: isFallback,
              status: hasTranslation ? entry!.status : 'published',
            }
          }
        }
      }

      const svgsPayload: Record<string, unknown> = {}
      if (include === 'all' || include === 'svgs') {
        for (const svg of svgsToRender) {
          const hasLocalizedSvg =
            locale === 'en-US' || svg.localizedLocales.includes(locale)
          const isFallback = !hasLocalizedSvg
          if (isFallback) fallbackCount += 1
          const resolvedLocale = hasLocalizedSvg ? locale : 'en-US'

          if (format === 'flat') {
            svgsPayload[svg.keyPath] = `/assets/svgs/${resolvedLocale}/${svg.keyPath}.svg`
          } else {
            svgsPayload[svg.keyPath] = {
              url: `/assets/svgs/${resolvedLocale}/${svg.keyPath}.svg`,
              resolvedLocale,
              fallback: isFallback,
              sha256: svg.sha256,
            }
          }
        }
      }

      const bodyPayload =
        format === 'flat'
          ? {
              ...(include !== 'svgs' ? staticTextPayload : {}),
              ...(include !== 'statictext' ? svgsPayload : {}),
            }
          : {
              meta: {
                project: project.slug,
                alias: 'production',
                resolvedEnvironment: project.activeProdLabel,
                container: container.slug,
                requestedLocale: locale,
                format,
                fallbackActive: fallbackCount > 0,
                fallbackCount,
                etag: '"W/zelda-prod-v2-1964"',
              },
              ...(include !== 'svgs' ? { staticText: staticTextPayload } : {}),
              ...(include !== 'statictext' ? { svgs: svgsPayload } : {}),
            }

      return HttpResponse.json(bodyPayload, {
        headers: {
          ETag: '"W/zelda-prod-v2-1964"',
        },
      })
    },
  ),

  // Screen 12 — Scoped API Tokens & HMAC Webhooks
  http.get(`${BASE}/api-webhooks`, () => {
    const denied = requireMswPermission(
      Permission.DELIVERY_VIEW,
      'Your role does not have access to API & Webhooks.',
    )
    if (denied) return denied
    const totalHits = mockDb.apiTokens.reduce((sum, t) => sum + t.hitCount, 0)
    return HttpResponse.json({
      summary: {
        activeTokensCount: mockDb.apiTokens.length,
        monthlyHits: totalHits,
        deliveryRatePct: 99.9,
        lastAliasEvent: mockDb.webhookDeliveries[0]?.timestamp ?? '2h ago',
      },
      tokens: mockDb.apiTokens,
      webhookConfig: mockDb.webhookConfig,
      deliveries: mockDb.webhookDeliveries,
      allowedHosts: mockDb.allowedWebhookHosts,
    })
  }),

  http.post(`${BASE}/api-webhooks/tokens`, async ({ request }) => {
    const denied = requireMswPermission(
      Permission.DELIVERY_VIEW,
      'Your role does not have permission to provision API tokens.',
    )
    if (denied) return denied
    const body = (await request.json()) as {
      name?: string
      projectId?: string
      scopeType?: 'production_alias' | 'explicit_env'
      envName?: string
      accessMode?: 'Read-Only' | 'Read-Write'
    }
    const name = body.name?.trim() || 'Scoped Delivery Key'
    const project = mockDb.projects.find((p) => p.id === body.projectId) ?? mockDb.projects[0]!
    const scopeType = body.scopeType ?? 'production_alias'
    const prefix = scopeType === 'production_alias' ? 'cd_live' : 'cd_stg'
    const shortId = Math.random().toString(36).slice(2, 10)
    const secret = Math.random().toString(36).slice(2, 18)
    const plainTextToken = `${prefix}_${shortId}_${secret}`
    const maskedPreview = `${prefix}_••••${shortId.slice(-4)}`

    const newToken = {
      id: `tok-${Date.now()}`,
      name,
      projectId: project.id,
      projectName: project.name,
      scopeType,
      scopeLabel: scopeType === 'production_alias' ? '● production alias' : body.envName || 'stage',
      accessMode: body.accessMode ?? 'Read-Only',
      maskedPreview,
      lastUsed: 'Just created',
      hitCount: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    }
    mockDb.apiTokens.unshift(newToken)
    return HttpResponse.json({ token: newToken, plainTextToken }, { status: 201 })
  }),

  http.delete(`${BASE}/api-webhooks/tokens/:tokenId`, ({ params }) => {
    const denied = requireMswPermission(
      Permission.DELIVERY_VIEW,
      'Your role does not have permission to revoke API tokens.',
    )
    if (denied) return denied
    const tokenId = String(params.tokenId)
    const idx = mockDb.apiTokens.findIndex((t) => t.id === tokenId)
    if (idx === -1) {
      return HttpResponse.json({ title: 'Token not found', status: 404 }, { status: 404 })
    }
    mockDb.apiTokens.splice(idx, 1)
    return new HttpResponse(null, { status: 204 })
  }),

  http.put(`${BASE}/api-webhooks/webhook`, async ({ request }) => {
    const denied = requireMswPermission(
      Permission.DELIVERY_VIEW,
      'Your role does not have permission to update webhook settings.',
    )
    if (denied) return denied
    const body = (await request.json()) as {
      endpointUrl?: string
      events?: string[]
    }
    const url = body.endpointUrl?.trim() ?? ''
    if (!url.startsWith('https://')) {
      return HttpResponse.json(
        {
          title: 'Invalid webhook URL',
          status: 400,
          detail: 'Webhook endpoint URL must use HTTPS.',
        },
        { status: 400 },
      )
    }
    mockDb.webhookConfig.endpointUrl = url
    if (Array.isArray(body.events)) {
      mockDb.webhookConfig.events = body.events
    }
    return HttpResponse.json(mockDb.webhookConfig)
  }),

  http.post(`${BASE}/api-webhooks/webhook/ping`, async ({ request }) => {
    const denied = requireMswPermission(
      Permission.DELIVERY_VIEW,
      'Your role does not have permission to ping webhooks.',
    )
    if (denied) return denied
    const body = (await request.json().catch(() => ({}))) as { endpointUrl?: string }
    const ts = Math.floor(Date.now() / 1000)
    const delivery = {
      id: `del-${Date.now()}`,
      event: 'webhook.test_ping',
      statusCode: 200,
      durationMs: 42,
      timestamp: 'Just now',
      signaturePreview: `X-ContentDesk-Signature: t=${ts},v1=a94f1c82d3e0...`,
      endpointUrl: body.endpointUrl?.trim() || mockDb.webhookConfig.endpointUrl,
    }
    mockDb.webhookDeliveries.unshift(delivery)
    return HttpResponse.json(delivery, { status: 201 })
  }),

  // Screen 13 — Admin Master Data & Centralized AI Settings
  http.get(`${BASE}/admin/master-data`, () => {
    const denied = requireMswAnyPermission(
      [Permission.ADMIN_RBAC, Permission.ADMIN_ACCESS],
      'Only Admins can access Master Data & AI settings.',
    )
    if (denied) return denied
    return HttpResponse.json({
      aiConfig: mockDb.masterData.aiConfig,
      locales: mockDb.masterData.locales,
      allowedDomains: mockDb.masterData.allowedDomains,
      allowedWebhookHosts: mockDb.allowedWebhookHosts,
    })
  }),

  http.put(`${BASE}/admin/master-data/ai`, async ({ request }) => {
    const denied = requireMswAnyPermission(
      [Permission.ADMIN_RBAC, Permission.ADMIN_ACCESS],
      'Only Admins can update AI settings.',
    )
    if (denied) return denied
    const body = (await request.json()) as Partial<typeof mockDb.masterData.aiConfig>
    mockDb.masterData.aiConfig = {
      ...mockDb.masterData.aiConfig,
      ...body,
      // Mandatory domain invariants cannot be disabled
      mandatoryLqaGate: true,
      excludeSvgFromAi: true,
    }
    return HttpResponse.json(mockDb.masterData.aiConfig)
  }),

  http.post(`${BASE}/admin/master-data/ai/test`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      provider?: string
      endpointUrl?: string
    }
    const latency = 142 + Math.floor(Math.random() * 68)
    mockDb.masterData.aiConfig.latencyMs = latency
    mockDb.masterData.aiConfig.connectionStatus = 'Connected'
    mockDb.masterData.aiConfig.lastTestedAt = 'Just now'
    return HttpResponse.json({
      ok: true,
      provider: body.provider ?? mockDb.masterData.aiConfig.provider,
      endpointUrl: body.endpointUrl ?? mockDb.masterData.aiConfig.endpointUrl,
      latencyMs: latency,
      testedAt: 'Just now',
    })
  }),

  http.post(`${BASE}/admin/master-data/locales`, async ({ request }) => {
    const body = (await request.json()) as {
      code?: string
      name?: string
      fallbackChain?: string[]
    }
    const code = body.code?.trim() ?? ''
    const name = body.name?.trim() ?? ''
    if (!code || !name) {
      return HttpResponse.json(
        { title: 'Invalid locale', status: 400, detail: 'Locale code and name are required.' },
        { status: 400 },
      )
    }
    if (mockDb.masterData.locales.some((l) => l.code.toLowerCase() === code.toLowerCase())) {
      return HttpResponse.json(
        { title: 'Duplicate locale', status: 409, detail: `Locale ${code} already exists.` },
        { status: 409 },
      )
    }
    const rawChain = (body.fallbackChain ?? []).filter((c) => c && c !== code)
    const fallbackChain = rawChain.includes('en-US') ? rawChain : [...rawChain, 'en-US']
    const nextLocale = {
      code,
      name,
      fallbackChain,
      isBase: false,
      isActive: true,
    }
    mockDb.masterData.locales.push(nextLocale)
    return HttpResponse.json(nextLocale, { status: 201 })
  }),

  http.patch(`${BASE}/admin/master-data/locales/:code`, async ({ params, request }) => {
    const code = decodeURIComponent(String(params.code))
    const locale = mockDb.masterData.locales.find((l) => l.code === code)
    if (!locale) {
      return HttpResponse.json({ title: 'Not found', status: 404 }, { status: 404 })
    }
    if (locale.isBase) {
      return HttpResponse.json(
        {
          title: 'Locked base locale',
          status: 400,
          detail: 'en-US is permanently locked as Mandatory Base and cannot be modified.',
        },
        { status: 400 },
      )
    }
    const body = (await request.json()) as {
      isActive?: boolean
      fallbackChain?: string[]
    }
    if (typeof body.isActive === 'boolean') {
      locale.isActive = body.isActive
    }
    if (Array.isArray(body.fallbackChain)) {
      const cleaned = body.fallbackChain.filter((c) => c && c !== code)
      locale.fallbackChain = cleaned.includes('en-US') ? cleaned : [...cleaned, 'en-US']
    }
    return HttpResponse.json(locale)
  }),

  http.post(`${BASE}/admin/master-data/domains`, async ({ request }) => {
    const body = (await request.json()) as { domain?: string; description?: string }
    const domain = (body.domain ?? '').trim().replace(/^@/, '').toLowerCase()
    if (!domain || !domain.includes('.')) {
      return HttpResponse.json(
        { title: 'Invalid domain', status: 400, detail: 'Provide a valid corporate domain (e.g. abb.com).' },
        { status: 400 },
      )
    }
    if (mockDb.masterData.allowedDomains.some((d) => d.domain === domain)) {
      return HttpResponse.json(
        { title: 'Duplicate domain', status: 409, detail: `@${domain} is already allowlisted.` },
        { status: 409 },
      )
    }
    const item = {
      id: `dom-${Date.now()}`,
      domain,
      description: body.description?.trim() || 'Verified Corporate Email Domain',
      isDefault: false,
      active: true,
      addedAt: new Date().toISOString().slice(0, 10),
    }
    mockDb.masterData.allowedDomains.push(item)
    return HttpResponse.json(item, { status: 201 })
  }),

  http.delete(`${BASE}/admin/master-data/domains/:id`, ({ params }) => {
    const id = String(params.id)
    const idx = mockDb.masterData.allowedDomains.findIndex((d) => d.id === id)
    if (idx === -1) {
      return HttpResponse.json({ title: 'Not found', status: 404 }, { status: 404 })
    }
    if (mockDb.masterData.allowedDomains[idx]?.isDefault) {
      return HttpResponse.json(
        { title: 'Locked domain', status: 400, detail: 'Default @in.abb.com domain cannot be removed.' },
        { status: 400 },
      )
    }
    mockDb.masterData.allowedDomains.splice(idx, 1)
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(`${BASE}/admin/master-data/webhook-hosts`, async ({ request }) => {
    const body = (await request.json()) as { host?: string }
    const host = (body.host ?? '').trim().toLowerCase()
    if (!host || /\s/.test(host) || !host.includes('.')) {
      return HttpResponse.json(
        {
          title: 'Invalid hostname',
          status: 400,
          detail: 'Enter a valid hostname or wildcard (e.g. hooks.abb.com or *.internal.abb).',
        },
        { status: 400 },
      )
    }
    if (!mockDb.allowedWebhookHosts.includes(host)) {
      mockDb.allowedWebhookHosts.push(host)
    }
    return HttpResponse.json({ allowedWebhookHosts: mockDb.allowedWebhookHosts }, { status: 201 })
  }),

  http.delete(`${BASE}/admin/master-data/webhook-hosts/:host`, ({ params }) => {
    const host = decodeURIComponent(String(params.host)).toLowerCase()
    const idx = mockDb.allowedWebhookHosts.indexOf(host)
    if (idx === -1) {
      return HttpResponse.json({ title: 'Not found', status: 404 }, { status: 404 })
    }
    mockDb.allowedWebhookHosts.splice(idx, 1)
    return new HttpResponse(null, { status: 204 })
  }),

  // Screen 14A — Users & RBAC Role Permission Matrix
  http.get(`${BASE}/admin/rbac/matrix`, () => {
    const denied = requireMswPermission(
      Permission.ADMIN_RBAC,
      'Only Admins can view Users & RBAC.',
    )
    if (denied) return denied
    return HttpResponse.json({
      totalInternalAccounts: mockDb.rbacMatrix.totalInternalAccounts,
      pendingPromotionCount: mockDb.rbacMatrix.pendingPromotionCount,
      totalPermissionsCount: 22,
      roles: mockDb.rbacMatrix.roles,
    })
  }),

  http.patch(
    `${BASE}/admin/rbac/roles/:roleId/permissions`,
    async ({ params, request }) => {
      const roleId = String(params.roleId)
      const body = (await request.json()) as {
        permissionKey?: string
        enabled?: boolean
      }
      const permissionKey = body.permissionKey ?? ''
      const enabled = Boolean(body.enabled)

      const role = mockDb.rbacMatrix.roles.find((r) => r.id === roleId)
      if (!role) {
        return HttpResponse.json({ title: 'Role not found', status: 404 }, { status: 404 })
      }

      // Enforce Admin-only and Admin/Manager-only safeguards
      const adminOnlyKeys = new Set(['ai.central_config', 'admin.master_data', 'admin.rbac_manage', 'admin.sql_backup'])
      const prodGateKeys = new Set(['lqa.prod_switch_hotfix', 'lqa.rollback_prod'])

      if (adminOnlyKeys.has(permissionKey) && role.id !== 'role-admin') {
        return HttpResponse.json(
          {
            title: 'Locked to Admin',
            status: 403,
            detail: 'This governance permission is strictly locked to the Admin role.',
          },
          { status: 403 },
        )
      }
      if (role.id === 'role-admin' && !enabled) {
        return HttpResponse.json(
          {
            title: 'Admin invariant',
            status: 400,
            detail: 'Admin role retains full platform permissions.',
          },
          { status: 400 },
        )
      }
      if (
        prodGateKeys.has(permissionKey) &&
        role.id !== 'role-admin' &&
        role.id !== 'role-manager'
      ) {
        return HttpResponse.json(
          {
            title: 'Strictly Admin & Manager Only',
            status: 403,
            detail: 'Production alias switching and emergency hotfixes require Admin or Manager.',
          },
          { status: 403 },
        )
      }

      const hadKey = role.grantedKeys.includes(permissionKey)
      if (enabled && !hadKey) {
        role.grantedKeys.push(permissionKey)
      } else if (!enabled && hadKey) {
        role.grantedKeys = role.grantedKeys.filter((k) => k !== permissionKey)
      }

      const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
      const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
      mockDb.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
        actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
        actorName: actor?.name ?? 'Aswin Rajan',
        projectId: 'proj-zelda',
        environmentName: 'Platform',
        action: 'RBAC_PERMISSION_UPDATED',
        targetKey: `${role.name}:${permissionKey}`,
        beforeValue: hadKey ? 'granted' : 'revoked',
        afterValue: enabled ? 'granted' : 'revoked',
        sha256Hash: auditHash,
      })

      return HttpResponse.json({ role, auditHash })
    },
  ),

  // Screen 14B — User Access & Scope Matrix + Credentials Modal
  http.get(`${BASE}/admin/rbac/users`, () => {
    const denied = requireMswPermission(
      Permission.ADMIN_RBAC,
      'Only Admins can view Users & RBAC.',
    )
    if (denied) return denied
    return HttpResponse.json({
      users: mockDb.rbacMatrix.users,
      roles: mockDb.rbacMatrix.roles.map((r) => ({ id: r.id, name: r.name })),
      projects: mockDb.projects.map((p) => ({
        id: p.id,
        name: p.name,
        activeProdEnvId: p.activeProdEnvId,
      })),
      environments: mockDb.environments.map((e) => ({
        id: e.id,
        projectId: e.projectId,
        name: e.name,
        isActiveProduction: e.isActiveProduction,
      })),
    })
  }),

  http.put(`${BASE}/admin/rbac/users/:userId`, async ({ params, request }) => {
    const userId = String(params.userId)
    const user = mockDb.rbacMatrix.users.find((u) => u.id === userId)
    if (!user) {
      return HttpResponse.json({ title: 'User not found', status: 404 }, { status: 404 })
    }
    const body = (await request.json()) as {
      roleId?: string
      status?: 'Active' | 'Locked' | 'Deactivated'
      restrictAuditAccess?: boolean
      blockSoftDeleteOverride?: boolean
      scopes?: Array<{
        projectId: string
        environmentIds: string[]
        containerSelection: string
        localeSelection: string
      }>
    }

    const prevSummary = `${user.roleName} (${user.status}, ${user.scopes.length} projects)`
    if (body.roleId) {
      const role = mockDb.rbacMatrix.roles.find((r) => r.id === body.roleId)
      if (role) {
        user.roleId = role.id
        user.roleName = role.name
      }
    }
    if (body.status) {
      user.status = body.status
    }
    if (typeof body.restrictAuditAccess === 'boolean') {
      user.restrictAuditAccess = body.restrictAuditAccess
    }
    if (typeof body.blockSoftDeleteOverride === 'boolean') {
      user.blockSoftDeleteOverride = body.blockSoftDeleteOverride
    }
    if (Array.isArray(body.scopes)) {
      user.scopes = body.scopes
      if (body.scopes.length > 0) {
        user.isNewSelfSignup = false
      }
    }

    const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
      actorName: actor?.name ?? 'Aswin Rajan',
      projectId: user.scopes[0]?.projectId ?? 'proj-zelda',
      environmentName: 'Platform',
      action: 'RBAC_USER_SCOPE_UPDATED',
      targetKey: user.email,
      beforeValue: prevSummary,
      afterValue: `${user.roleName} (${user.status}, ${user.scopes.length} projects)`,
      sha256Hash: auditHash,
    })

    return HttpResponse.json({ user, auditHash })
  }),

  http.post(`${BASE}/admin/rbac/users/:userId/temp-password`, ({ params }) => {
    const userId = String(params.userId)
    const user = mockDb.rbacMatrix.users.find((u) => u.id === userId)
    if (!user) {
      return HttpResponse.json({ title: 'User not found', status: 404 }, { status: 404 })
    }
    user.mustChangePassword = true
    const tempPassword = `CD-Tmp-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`
    const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
      actorName: actor?.name ?? 'Aswin Rajan',
      projectId: user.scopes[0]?.projectId ?? 'proj-zelda',
      environmentName: 'Platform',
      action: 'ADMIN_TEMP_PASSWORD_ISSUED',
      targetKey: user.email,
      beforeValue: 'active_session',
      afterValue: 'sessions_revoked_force_reset',
      sha256Hash: auditHash,
    })

    return HttpResponse.json({ tempPassword, auditHash }, { status: 201 })
  }),

  http.post(`${BASE}/admin/rbac/users`, async ({ request }) => {
    const body = (await request.json()) as {
      name?: string
      email?: string
      roleId?: string
      scopes?: Array<{
        projectId: string
        environmentIds: string[]
        containerSelection: string
        localeSelection: string
      }>
    }
    const name = body.name?.trim() ?? ''
    const email = body.email?.trim().toLowerCase() ?? ''
    if (!name || !email.endsWith('@in.abb.com')) {
      return HttpResponse.json(
        {
          title: 'Invalid corporate account',
          status: 400,
          detail: 'Full name and a valid @in.abb.com email address are required.',
        },
        { status: 400 },
      )
    }
    if (mockDb.rbacMatrix.users.some((u) => u.email.toLowerCase() === email)) {
      return HttpResponse.json(
        { title: 'Duplicate account', status: 409, detail: `${email} already exists.` },
        { status: 409 },
      )
    }

    const role =
      mockDb.rbacMatrix.roles.find((r) => r.id === body.roleId) ??
      mockDb.rbacMatrix.roles.find((r) => r.id === 'role-viewer')!
    const parts = name.split(/\s+/).filter(Boolean)
    const initials =
      parts.length >= 2
        ? `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase()
        : name.slice(0, 2).toUpperCase()

    const scopes = Array.isArray(body.scopes) ? body.scopes : []
    const newUser = {
      id: `usr-${Date.now()}`,
      name,
      email,
      initials,
      roleId: role.id,
      roleName: role.name,
      status: 'Active' as const,
      isNewSelfSignup: scopes.length === 0,
      mustChangePassword: true,
      restrictAuditAccess: false,
      blockSoftDeleteOverride: role.id !== 'role-admin' && role.id !== 'role-manager',
      scopes,
    }
    mockDb.rbacMatrix.users.unshift(newUser)
    mockDb.rbacMatrix.totalInternalAccounts = mockDb.rbacMatrix.users.length

    const tempPassword = `CD-Tmp-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`
    const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
      actorName: actor?.name ?? 'Aswin Rajan',
      projectId: scopes[0]?.projectId ?? 'proj-zelda',
      environmentName: 'Platform',
      action: 'RBAC_USER_CREATED',
      targetKey: newUser.email,
      beforeValue: 'none',
      afterValue: `${newUser.roleName} (${scopes.length} projects)`,
      sha256Hash: auditHash,
    })

    return HttpResponse.json({ user: newUser, tempPassword, auditHash }, { status: 201 })
  }),

  // Screen 15 — Scoped SHA-256 Activity Audit Trail
  http.get(`${BASE}/admin/audit`, ({ request }) => {
    const denied = requireMswPermission(
      Permission.AUDIT_VIEW,
      'Your role does not have access to Activity Audit.',
    )
    if (denied) return denied
    const url = new URL(request.url)
    const tab = url.searchParams.get('tab') ?? 'all'
    const projectFilter = url.searchParams.get('projectId') ?? 'all'
    const envFilter = url.searchParams.get('environmentName') ?? 'all'
    const actorTypeFilter = url.searchParams.get('actorType') ?? 'all'
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()
    const cursor = Number(url.searchParams.get('cursor') ?? '0')
    const limit = Number(url.searchParams.get('limit') ?? '8')

    const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const isAdmin = currentUser?.roleName === 'Admin'

    // Build hard isolation map: projectId -> Set<envName>
    const allowedByProject = new Map<string, Set<string>>()
    for (const scope of currentUser?.scopes ?? []) {
      const envNames = new Set(
        scope.environmentIds
          .map((eid) => mockDb.environments.find((e) => e.id === eid)?.name)
          .filter((n): n is string => Boolean(n)),
      )
      allowedByProject.set(scope.projectId, envNames)
    }

    const classifyActorType = (
      actorEmail: string,
      action: string,
    ): 'Human' | 'AI' | 'API' | 'System' => {
      if (actorEmail.includes('ai-engine') || action.includes('AI_')) return 'AI'
      if (actorEmail.includes('token-') || action.includes('API_') || action.includes('WEBHOOK'))
        return 'API'
      if (action.startsWith('RBAC_') || action.startsWith('ADMIN_') || action.includes('BACKUP'))
        return 'System'
      return 'Human'
    }

    // Hard Scope Isolation: non-Admins strictly see ONLY logs within their granted Project+Env
    const scopedLogs = mockDb.auditLogs
      .map((log) => {
        const projectName =
          mockDb.projects.find((p) => p.id === log.projectId)?.name ?? log.projectId
        const actorType = classifyActorType(log.actorEmail, log.action)
        return {
          ...log,
          projectName,
          actorType,
        }
      })
      .filter((log) => {
        if (isAdmin) return true
        // Non-Admin cannot see Platform/System/RBAC events
        if (
          log.environmentName === 'Platform' ||
          log.actorType === 'System' ||
          log.action.startsWith('RBAC_') ||
          log.action.startsWith('ADMIN_')
        ) {
          return false
        }
        const allowedEnvs = allowedByProject.get(log.projectId)
        if (!allowedEnvs) return false
        return allowedEnvs.has(log.environmentName)
      })

    const filtered = scopedLogs.filter((log) => {
      if (tab === 'hotfixes') {
        if (
          !['PROD_ALIAS_SWITCH', 'LIVE_HOTFIX', 'PROD_ROLLBACK', 'ENV_CLONE_COMPLETED'].includes(
            log.action,
          )
        ) {
          return false
        }
      } else if (tab === 'ai') {
        if (log.actorType !== 'AI' && !log.action.includes('AI_')) return false
      } else if (tab === 'rbac') {
        if (!isAdmin) return false
        if (
          log.actorType !== 'System' &&
          !log.action.startsWith('RBAC_') &&
          !log.action.startsWith('ADMIN_') &&
          !log.action.includes('SOFT_DELETE')
        ) {
          return false
        }
      }

      if (projectFilter !== 'all' && log.projectId !== projectFilter) return false
      if (envFilter !== 'all' && log.environmentName !== envFilter) return false
      if (actorTypeFilter !== 'all' && log.actorType !== actorTypeFilter) return false
      if (search) {
        const hay =
          `${log.actorName} ${log.actorEmail} ${log.action} ${log.targetKey} ${log.projectName} ${log.environmentName} ${log.sha256Hash}`.toLowerCase()
        if (!hay.includes(search)) return false
      }
      return true
    })

    const pageItems = filtered.slice(cursor, cursor + limit)
    const nextCursor = cursor + limit < filtered.length ? cursor + limit : null

    const prodHotfixEvents = scopedLogs.filter((l) =>
      ['PROD_ALIAS_SWITCH', 'LIVE_HOTFIX', 'PROD_ROLLBACK'].includes(l.action),
    ).length
    const aiRuns = scopedLogs.filter((l) => l.actorType === 'AI').length
    const rbacSoftDeleteActions = scopedLogs.filter(
      (l) => l.action.startsWith('RBAC_') || l.action.includes('SOFT_DELETE'),
    ).length

    const scopeLabel = isAdmin
      ? 'All Projects & Environments (Admin)'
      : Array.from(allowedByProject.entries())
          .map(([pid, envs]) => {
            const pName = mockDb.projects.find((p) => p.id === pid)?.name ?? pid
            return `${pName} (${Array.from(envs).join(', ')})`
          })
          .join(' • ') || 'No Assigned Scopes'

    return HttpResponse.json({
      items: pageItems,
      nextCursor,
      totalScopedCount: filtered.length,
      scopeLabel,
      isAdmin,
      chainStatus: 'verified' as const,
      kpis: {
        visibleEvents: scopedLogs.length,
        prodHotfixEvents,
        aiRuns,
        rbacSoftDeleteActions,
      },
    })
  }),

  http.post(`${BASE}/admin/audit/verify`, () => {
    const currentUser = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const isAdmin = currentUser?.roleName === 'Admin'
    const checkedCount = isAdmin ? mockDb.auditLogs.length : Math.min(mockDb.auditLogs.length, 6)
    return HttpResponse.json({
      verified: true,
      checkedCount,
      rootHash: '528dd6b52805a78fdeffe9d2c981aa692407e2c6455c2824e728a4c352ab03d6',
      verifiedAt: new Date().toISOString(),
    })
  }),

  // Screen 16 — SQL Server Database Backup, Restore & Automated Scheduler
  http.get(`${BASE}/admin/backups`, () => {
    const denied = requireMswPermission(
      Permission.ADMIN_BACKUP,
      'Only Admins can access Database Backups.',
    )
    if (denied) return denied
    const history = mockDb.sqlBackup.history
    const latest = history[0]
    return HttpResponse.json({
      directory: mockDb.sqlBackup.directory,
      schedule: mockDb.sqlBackup.schedule,
      history,
      kpis: {
        lastSuccessLabel: latest ? 'Today, 02:00' : 'None',
        latestSizeMb: latest?.sizeMb ?? 42.8,
        scheduleSummary: `${mockDb.sqlBackup.schedule.frequency} • ${mockDb.sqlBackup.schedule.runTimeIst.replace(' AM', '').replace(' PM', '')}`,
        totalCount: history.length,
      },
    })
  }),

  http.post(`${BASE}/admin/backups/manual`, async ({ request }) => {
    const denied = requireMswPermission(
      Permission.ADMIN_BACKUP,
      'Only Admins can create Database Backups.',
    )
    if (denied) return denied
    const body = (await request.json()) as {
      directory?: string
      fileName?: string
      notes?: string
      compression?: boolean
    }
    const rawFile = body.fileName?.trim() ?? ''
    const fileName =
      rawFile ||
      `ContentDeskDb_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}_${Date.now().toString().slice(-6)}.bak`

    const validRegex = /^[A-Za-z0-9_-]{1,80}\.bak$/
    if (!validRegex.test(fileName)) {
      return HttpResponse.json(
        {
          title: 'Invalid backup filename',
          status: 400,
          detail: 'Filename must match ^[A-Za-z0-9_-]{1,80}\\.bak$ (no path traversal).',
        },
        { status: 400 },
      )
    }

    if (body.directory?.trim()) {
      mockDb.sqlBackup.directory = body.directory.trim()
    }

    const record = {
      id: `bkp-${Date.now()}`,
      fileName,
      type: 'Manual' as const,
      sizeMb: body.compression !== false ? 42.9 : 118.4,
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' ') + ' IST',
      compression: body.compression !== false ? 'ZSTD (LEVEL=LOW)' : 'Uncompressed',
      notes: body.notes?.trim() || 'Manual on-demand SQL Server snapshot',
      status: 'Verified' as const,
      sha256: `${Math.random().toString(16).slice(2, 18)}${Math.random().toString(16).slice(2, 18)}`,
    }
    mockDb.sqlBackup.history.unshift(record)

    const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
      actorName: actor?.name ?? 'Aswin Rajan',
      projectId: 'proj-zelda',
      environmentName: 'Platform',
      action: 'SQL_BACKUP_CREATED',
      targetKey: `${mockDb.sqlBackup.directory}/${fileName}`,
      beforeValue: `${mockDb.sqlBackup.history.length - 1} snapshots`,
      afterValue: `${record.fileName} (${record.sizeMb} MB, ${record.compression})`,
      sha256Hash: auditHash,
    })

    return HttpResponse.json({ backup: record, auditHash }, { status: 201 })
  }),

  http.put(`${BASE}/admin/backups/schedule`, async ({ request }) => {
    const body = (await request.json()) as Partial<typeof mockDb.sqlBackup.schedule>
    mockDb.sqlBackup.schedule = {
      ...mockDb.sqlBackup.schedule,
      ...body,
    }
    const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
      actorName: actor?.name ?? 'Aswin Rajan',
      projectId: 'proj-zelda',
      environmentName: 'Platform',
      action: 'SQL_BACKUP_SCHEDULE_UPDATED',
      targetKey: 'sql.backup.scheduler',
      beforeValue: 'previous_schedule',
      afterValue: `${mockDb.sqlBackup.schedule.frequency} @ ${mockDb.sqlBackup.schedule.runTimeIst} (keep ${mockDb.sqlBackup.schedule.retentionCount})`,
      sha256Hash: auditHash,
    })
    return HttpResponse.json({ schedule: mockDb.sqlBackup.schedule, auditHash })
  }),

  http.post(`${BASE}/admin/backups/run-scheduled`, () => {
    const fileName = `ContentDeskDb_auto_${Date.now().toString().slice(-6)}.bak`
    const record = {
      id: `bkp-${Date.now()}`,
      fileName,
      type: 'Automated' as const,
      sizeMb: mockDb.sqlBackup.schedule.autoCompression ? 42.8 : 117.9,
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' ') + ' IST',
      compression: mockDb.sqlBackup.schedule.autoCompression ? 'ZSTD (LEVEL=LOW)' : 'Uncompressed',
      notes: `Immediate ${mockDb.sqlBackup.schedule.frequency} scheduled job execution`,
      status: 'Verified' as const,
      sha256: `${Math.random().toString(16).slice(2, 18)}${Math.random().toString(16).slice(2, 18)}`,
    }
    mockDb.sqlBackup.history.unshift(record)
    return HttpResponse.json({ backup: record }, { status: 201 })
  }),

  http.post(`${BASE}/admin/backups/restore`, async ({ request }) => {
    const body = (await request.json()) as {
      sourceFileName?: string
      reason?: string
      confirmText?: string
    }
    const reason = body.reason?.trim() ?? ''
    if (!reason) {
      return HttpResponse.json(
        { title: 'Reason required', status: 400, detail: 'Mandatory Restore Reason is required.' },
        { status: 400 },
      )
    }
    if (body.confirmText?.trim() !== 'RESTORE') {
      return HttpResponse.json(
        { title: 'Confirmation required', status: 400, detail: 'Type RESTORE to confirm.' },
        { status: 400 },
      )
    }

    const fileName = body.sourceFileName?.trim() || mockDb.sqlBackup.history[0]?.fileName || 'ContentDeskDb.bak'
    const restoreRecord = {
      id: `bkp-rst-${Date.now()}`,
      fileName,
      type: 'Restore' as const,
      sizeMb: 42.8,
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' ') + ' IST',
      compression: 'ZSTD (LEVEL=LOW)',
      notes: `Restored [ContentDeskDb] WITH REPLACE — ${reason}`,
      status: 'Completed' as const,
      sha256: `${Math.random().toString(16).slice(2, 18)}${Math.random().toString(16).slice(2, 18)}`,
    }
    mockDb.sqlBackup.history.unshift(restoreRecord)

    const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    const auditHash = `sha256-${Math.random().toString(16).slice(2, 14)}`
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
      actorName: actor?.name ?? 'Aswin Rajan',
      projectId: 'proj-zelda',
      environmentName: 'Platform',
      action: 'SQL_DATABASE_RESTORED',
      targetKey: `[ContentDeskDb] <- ${fileName}`,
      beforeValue: 'live_db_state',
      afterValue: `Restored from ${fileName}`,
      hotfixReason: reason,
      sha256Hash: auditHash,
    })

    return HttpResponse.json({ restore: restoreRecord, auditHash }, { status: 201 })
  }),

  http.delete(`${BASE}/admin/backups/:id`, ({ params }) => {
    const id = String(params.id)
    const idx = mockDb.sqlBackup.history.findIndex((b) => b.id === id)
    if (idx === -1) {
      return HttpResponse.json({ title: 'Not found', status: 404 }, { status: 404 })
    }
    const [removed] = mockDb.sqlBackup.history.splice(idx, 1)
    const actor = mockDb.users.find((u) => u.email === mockDb.currentUserEmail)
    mockDb.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      actorEmail: actor?.email ?? 'aswin.rajan@in.abb.com',
      actorName: actor?.name ?? 'Aswin Rajan',
      projectId: 'proj-zelda',
      environmentName: 'Platform',
      action: 'SQL_BACKUP_DELETED',
      targetKey: removed?.fileName ?? id,
      beforeValue: 'present',
      afterValue: 'deleted_from_storage',
      sha256Hash: `sha256-${Math.random().toString(16).slice(2, 14)}`,
    })
    return new HttpResponse(null, { status: 204 })
  }),
]
