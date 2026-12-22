export type ContentStatus =
  | 'published'
  | 'approved'
  | 'ai_draft'
  | 'needs_review'
  | 'outdated'
  | 'qa_error'
  | 'missing'

export interface MockProject {
  id: string
  slug: string
  name: string
  description: string
  activeProdEnvId: string
  activeProdLabel: string
  envCount: number
  staticTextCount: number
  svgCount: number
  localeCount: number
  completionPct: number
  segmentBreakdown: {
    publishedPct: number
    approvedPct: number
    draftPct: number
  }
  pendingLqaCount: number
  contributors: string[]
  iconName: 'cpu' | 'shopping-cart' | 'zap'
  slotColor: 'sky' | 'mint' | 'peach'
}

export interface MockLqaPreviewItem {
  id: string
  projectId: string
  projectName: string
  projectSlot: 'sky' | 'mint' | 'peach'
  keyPath: string
  locale: string
  ruleQaLabel: string
  ruleQaStatus: 'approved' | 'qa_error' | 'needs_review'
}

export interface MockLqaQueueItem {
  id: string
  projectId: string
  projectName: string
  projectSlot: 'sky' | 'mint' | 'peach'
  environmentId: string
  environmentName: string
  containerId: string
  containerSlug: string
  keyPath: string
  locale: string
  category: 'qa_error' | 'ai_draft' | 'outdated'
  confidence: number
  sourceText: string
  previousSourceText?: string
  targetText: string
  maxLength: number
  aiCritique?: string
  suggestedFix?: string
  updatedAt: string
}

export interface MockEnvironment {
  id: string
  projectId: string
  name: string
  isActiveProduction: boolean
  isCloning?: boolean
  clonedFrom: string
  containerCount: number
  keyCount: number
  svgCount: number
  statusKind: 'active_prod' | 'ready_release' | 'active_dev' | 'rollback_target'
  statusLabel: string
  pendingChecksErrors: number
  updatedAt: string
}

export interface MockContainer {
  id: string
  projectId: string
  environmentId?: string
  slug: string
  name: string
  description: string
  staticTextCount: number
  svgCount: number
  pendingLqa: number
  completionPct: number
  segmentBreakdown: {
    publishedPct: number
    reviewPct: number
    fallbackPct: number
  }
  slotColor: 'sky' | 'mint' | 'peach' | 'cream'
  focusType: 'statictext' | 'svg'
  updatedAt: string
}

export interface MockStaticTextLocale {
  locale: string
  value: string
  status: ContentStatus
  lqaConfidence?: number
  updatedBy: string
  updatedAt: string
}

export interface MockStaticTextKey {
  id: string
  projectId: string
  environmentId: string
  containerId: string
  keyPath: string
  enUsValue: string
  translatorNotes?: string
  formatMode?: 'plain' | 'richtext'
  maxLength: number
  translations: Record<string, MockStaticTextLocale>
}

export interface MockStaticTextVersion {
  version: number
  timestamp: string
  actor: string
  status: ContentStatus
  reason: string
  enUsValue: string
}

export interface MockSvgAsset {
  id: string
  projectId: string
  environmentId: string
  containerId: string
  keyPath: string
  title?: string
  sizeKb?: number
  updatedThisWeek?: boolean
  sha256: string
  enUsSvg: string
  localeSvgs?: Record<string, string>
  localizedLocales: string[]
  fallbackLocales: string[]
  updatedAt: string
}

export interface MockGlossaryEntry {
  id: string
  term: string
  targetLocale: string
  preferredTranslation: string
  forbidden: boolean
  domain: string
  ruleType: 'non_translatable' | 'protected_symbol' | 'approved_equivalent' | 'forbidden'
  scope: 'global' | 'proj-zelda' | 'proj-goselect' | 'proj-servo'
  scopeLabel: string
  equivalents: Record<string, string>
  usageCount: number
  enabled: boolean
}

export interface MockTranslationMemoryEntry {
  id: string
  sourceText: string
  targetLocale: string
  targetText: string
  scope: 'global' | 'proj-zelda' | 'proj-goselect' | 'proj-servo'
  scopeLabel: string
  usageCount: number
  approvedBy: string
  updatedAt: string
}

export interface MockRole {
  id: string
  name: string
  description: string
  permissions: string[]
}

export interface MockUser {
  id: string
  email: string
  name: string
  initials: string
  roleId: string
  roleName: string
  mustChangePassword?: boolean
  scopes: Array<{ projectId: string; environmentIds: string[] }>
}

export interface MockAuditLog {
  id: string
  timestamp: string
  actorName: string
  actorEmail: string
  action: string
  projectId: string
  environmentName: string
  targetKey: string
  beforeValue: string
  afterValue: string
  sha256Hash: string
  hotfixReason?: string
}

export interface MockBackupRecord {
  id: string
  createdAt: string
  type: 'Full' | 'Differential'
  sizeMb: number
  status: 'Verified' | 'Completed'
  sha256: string
}

export interface MockApiToken {
  id: string
  name: string
  projectId: string
  projectName: string
  scopeType: 'production_alias' | 'explicit_env'
  scopeLabel: string
  accessMode: 'Read-Only' | 'Read-Write'
  maskedPreview: string
  lastUsed: string
  hitCount: number
  createdAt: string
}

export interface MockWebhookDelivery {
  id: string
  event: string
  statusCode: number
  durationMs: number
  timestamp: string
  signaturePreview: string
  endpointUrl: string
}

export interface MockNotification {
  id: string
  title: string
  body: string
  timeAgo: string
  unread: boolean
  tone: 'review' | 'prod' | 'ai'
  href: string
  projectId?: string
  environmentId?: string
  permission?: string
}

export const ALL_PERMISSIONS: string[] = [
  'project.read',
  'project.create',
  'project.duplicate',
  'env.read',
  'env.clone',
  'env.switch_prod',
  'env.rollback_prod',
  'env.hotfix_prod',
  'container.read',
  'container.manage',
  'statictext.read',
  'statictext.write',
  'statictext.delete',
  'svg.read',
  'svg.upload',
  'ai.translate_batch',
  'lqa.review',
  'lqa.approve',
  'glossary.manage',
  'export.download',
  'Excel.Import',
  'Delivery.View',
  'Audit.View',
  'Admin.Access',
  'admin.rbac',
  'admin.backup',
]

export const mockRoles: MockRole[] = [
  {
    id: 'role-admin',
    name: 'Admin',
    description: 'Full platform governance, AI configuration, RBAC, Active Prod switches & SQL backups.',
    permissions: [...ALL_PERMISSIONS],
  },
  {
    id: 'role-manager',
    name: 'Manager',
    description: 'Production alias switching, rollbacks, hotfixes, and cross-project LQA sign-off.',
    permissions: ALL_PERMISSIONS.filter(
      (p) => p !== 'Admin.Access' && p !== 'admin.rbac' && p !== 'admin.backup',
    ),
  },
  {
    id: 'role-dev',
    name: 'Developer',
    description: 'Scoped authoring in dev/stage environments, StaticText & SVG uploads, and exports.',
    permissions: [
      'project.read',
      'env.read',
      'container.read',
      'container.manage',
      'statictext.read',
      'statictext.write',
      'svg.read',
      'svg.upload',
      'ai.translate_batch',
      'glossary.manage',
      'export.download',
      'Excel.Import',
      'Delivery.View',
      'Audit.View',
    ],
  },
  {
    id: 'role-reviewer',
    name: 'Reviewer',
    description: 'Human LQA queue review, glossary enforcement, and approval sign-off.',
    permissions: [
      'project.read',
      'env.read',
      'container.read',
      'statictext.read',
      'svg.read',
      'lqa.review',
      'lqa.approve',
      'glossary.manage',
      'Audit.View',
    ],
  },
  {
    id: 'role-translator',
    name: 'Translator',
    description: 'Target locale editing and AI draft refinement within assigned containers.',
    permissions: [
      'project.read',
      'env.read',
      'container.read',
      'statictext.read',
      'statictext.write',
      'ai.translate_batch',
      'export.download',
      'Excel.Import',
    ],
  },
  {
    id: 'role-viewer',
    name: 'Viewer',
    description: 'Read-only access to assigned project keys and exports.',
    permissions: ['project.read', 'env.read', 'container.read', 'statictext.read', 'svg.read'],
  },
]

export const mockUsers: MockUser[] = [
  {
    id: 'usr-aswin',
    email: 'aswin.rajan@in.abb.com',
    name: 'Aswin Rajan',
    initials: 'AR',
    roleId: 'role-admin',
    roleName: 'Admin',
    scopes: [
      {
        projectId: 'proj-zelda',
        environmentIds: ['env-zelda-dev', 'env-zelda-stage', 'env-zelda-prod-v1', 'env-zelda-prod-v2'],
      },
      {
        projectId: 'proj-goselect',
        environmentIds: ['env-goselect-dev', 'env-goselect-stage', 'env-goselect-prod-v1', 'env-goselect-prod-v2'],
      },
      {
        projectId: 'proj-servo',
        environmentIds: ['env-servo-dev', 'env-servo-stage', 'env-servo-prod-v1'],
      },
    ],
  },
  {
    id: 'usr-fyodor',
    email: 'fyodor.dostoevsky@in.abb.com',
    name: 'Fyodor Dostoevsky',
    initials: 'FD',
    roleId: 'role-reviewer',
    roleName: 'Reviewer',
    scopes: [
      {
        projectId: 'proj-zelda',
        environmentIds: ['env-zelda-dev', 'env-zelda-stage'],
      },
      {
        projectId: 'proj-goselect',
        environmentIds: ['env-goselect-stage'],
      },
    ],
  },
  {
    id: 'usr-john',
    email: 'john.doe@in.abb.com',
    name: 'John Doe',
    initials: 'JD',
    roleId: 'role-dev',
    roleName: 'Developer',
    scopes: [
      {
        projectId: 'proj-zelda',
        environmentIds: ['env-zelda-dev'],
      },
      {
        projectId: 'proj-goselect',
        environmentIds: ['env-goselect-dev', 'env-goselect-stage'],
      },
    ],
  },
  {
    id: 'usr-william',
    email: 'william.shakespeare@in.abb.com',
    name: 'William Shakespeare',
    initials: 'WS',
    roleId: 'role-translator',
    roleName: 'Translator',
    mustChangePassword: true,
    scopes: [
      {
        projectId: 'proj-zelda',
        environmentIds: ['env-zelda-dev', 'env-zelda-stage'],
      },
    ],
  },
  {
    id: 'usr-linus',
    email: 'linus.torvalds@in.abb.com',
    name: 'Linus Torvalds',
    initials: 'LT',
    roleId: 'role-viewer',
    roleName: 'Viewer',
    scopes: [],
  },
]

export const mockProjects: MockProject[] = [
  {
    id: 'proj-zelda',
    slug: 'zelda',
    name: 'Zelda',
    description: 'Industrial drive configuration & HMI UI',
    activeProdEnvId: 'env-zelda-prod-v2',
    activeProdLabel: 'prod-v2',
    envCount: 4,
    staticTextCount: 1840,
    svgCount: 124,
    localeCount: 12,
    completionPct: 94,
    segmentBreakdown: { publishedPct: 94, approvedPct: 4, draftPct: 2 },
    pendingLqaCount: 7,
    contributors: ['AR', 'FD', 'JD', 'LT'],
    iconName: 'cpu',
    slotColor: 'sky',
  },
  {
    id: 'proj-goselect',
    slug: 'goselect',
    name: 'GoSelect',
    description: 'Product sizing & selection web platform',
    activeProdEnvId: 'env-goselect-prod-v2',
    activeProdLabel: 'prod-v4',
    envCount: 3,
    staticTextCount: 1920,
    svgCount: 112,
    localeCount: 14,
    completionPct: 89,
    segmentBreakdown: { publishedPct: 89, approvedPct: 8, draftPct: 3 },
    pendingLqaCount: 5,
    contributors: ['AR', 'JD', 'LT'],
    iconName: 'shopping-cart',
    slotColor: 'mint',
  },
  {
    id: 'proj-servo',
    slug: 'servo',
    name: 'Servo',
    description: 'Servo motion control catalog & diagrams',
    activeProdEnvId: 'env-servo-prod-v1',
    activeProdLabel: 'prod-v1',
    envCount: 3,
    staticTextCount: 752,
    svgCount: 72,
    localeCount: 8,
    completionPct: 78,
    segmentBreakdown: { publishedPct: 78, approvedPct: 15, draftPct: 7 },
    pendingLqaCount: 0,
    contributors: ['AR', 'FD', 'JD', 'LT'],
    iconName: 'zap',
    slotColor: 'peach',
  },
]

export const mockLqaQueueItems: MockLqaQueueItem[] = [
  {
    id: 'lqa-q-1',
    projectId: 'proj-zelda',
    projectName: 'Zelda',
    projectSlot: 'sky',
    environmentId: 'env-zelda-stage',
    environmentName: 'stage',
    containerId: 'ctr-drive-sizing',
    containerSlug: 'drive-sizing-wizard',
    keyPath: 'wizard.torque.formula_hint',
    locale: 'es-ES',
    category: 'qa_error',
    confidence: 62,
    sourceText: 'Calculate rotor flux λ = 2π · {inertia} in wizard.',
    targetText: 'Calcular el flujo del rotor lambda = 2pi · {inertia} en el asistente de motor ABB.',
    maxLength: 75,
    aiCritique:
      'Symbols λ and 2π were spelled out ("lambda", "2pi"), triggering blocking Rule QA errors, and text exceeds 75 chars by +7 chars.',
    suggestedFix: 'Calcular flujo λ = 2π · {inertia} en el asistente.',
    updatedAt: '9m ago',
  },
  {
    id: 'lqa-q-2',
    projectId: 'proj-goselect',
    projectName: 'GoSelect',
    projectSlot: 'mint',
    environmentId: 'env-goselect-stage',
    environmentName: 'stage',
    containerId: 'ctr-checkout-quotes',
    containerSlug: 'checkout-and-quotes',
    keyPath: 'checkout.bom.export_summary',
    locale: 'de-DE',
    category: 'ai_draft',
    confidence: 96,
    sourceText: 'Export {count} drive items to BOM sheet.',
    targetText: '{count} Antriebspositionen in Stückliste exportieren.',
    maxLength: 75,
    updatedAt: '14m ago',
  },
  {
    id: 'lqa-q-3',
    projectId: 'proj-zelda',
    projectName: 'Zelda',
    projectSlot: 'sky',
    environmentId: 'env-zelda-stage',
    environmentName: 'stage',
    containerId: 'ctr-error-diag',
    containerSlug: 'error-and-diagnostics',
    keyPath: 'fault.overcurrent.reset_hint',
    locale: 'ja-JP',
    category: 'outdated',
    confidence: 84,
    sourceText: 'Wait {seconds}s before resetting DC bus fault.',
    previousSourceText: 'Wait {seconds}s before resetting fault.',
    targetText: 'DCバス障害をリセットする前に {seconds} 秒お待ちください。',
    maxLength: 75,
    updatedAt: '22m ago',
  },
  {
    id: 'lqa-q-4',
    projectId: 'proj-zelda',
    projectName: 'Zelda',
    projectSlot: 'sky',
    environmentId: 'env-zelda-prod-v2',
    environmentName: 'prod-v2',
    containerId: 'ctr-drive-sizing',
    containerSlug: 'drive-sizing-wizard',
    keyPath: 'wizard.thermal.derating_alert',
    locale: 'es-ES',
    category: 'qa_error',
    confidence: 74,
    sourceText: 'Warning: ambient ΔT exceeds {maxTemp}°C; reduce output current by 15%.',
    targetText: 'Advertencia: la temperatura ambiente supera los {maxTemp} C; reduzca la corriente.',
    maxLength: 85,
    aiCritique: 'Missing ΔT and ° symbols in es-ES translation.',
    suggestedFix: 'Advertencia: ΔT supera {maxTemp}°C; reduzca corriente 15%.',
    updatedAt: '18m ago',
  },
  {
    id: 'lqa-q-5',
    projectId: 'proj-goselect',
    projectName: 'GoSelect',
    projectSlot: 'mint',
    environmentId: 'env-goselect-stage',
    environmentName: 'stage',
    containerId: 'ctr-checkout-quotes',
    containerSlug: 'checkout-and-quotes',
    keyPath: 'quote.rfq.submit_cta',
    locale: 'fr-FR',
    category: 'ai_draft',
    confidence: 95,
    sourceText: 'Submit RFQ for {motor_count} motors',
    targetText: 'Soumettre la demande de devis pour {motor_count} moteurs',
    maxLength: 70,
    updatedAt: '31m ago',
  },
  {
    id: 'lqa-q-6',
    projectId: 'proj-servo',
    projectName: 'Servo',
    projectSlot: 'peach',
    environmentId: 'env-servo-stage',
    environmentName: 'stage',
    containerId: 'ctr-servo-tuning',
    containerSlug: 'servo-tuning',
    keyPath: 'servo.pid.gain_hint',
    locale: 'de-DE',
    category: 'ai_draft',
    confidence: 89,
    sourceText: 'Set proportional gain Kp ≤ 2.5 for {axis} axis.',
    targetText: 'Proportionalverstärkung Kp ≤ 2.5 für Achse {axis} einstellen.',
    maxLength: 75,
    updatedAt: '40m ago',
  },
]

export const mockLqaPreviewItems: MockLqaPreviewItem[] = [
  {
    id: 'lqa-prev-1',
    projectId: 'proj-zelda',
    projectName: 'Zelda',
    projectSlot: 'sky',
    keyPath: 'wizard.torque.formula_hint',
    locale: 'de-DE',
    ruleQaLabel: 'Symbol π Verified',
    ruleQaStatus: 'approved',
  },
  {
    id: 'lqa-prev-2',
    projectId: 'proj-goselect',
    projectName: 'GoSelect',
    projectSlot: 'mint',
    keyPath: 'checkout.bom.export_summary',
    locale: 'ja-JP',
    ruleQaLabel: 'Char Overflow',
    ruleQaStatus: 'qa_error',
  },
  {
    id: 'lqa-prev-3',
    projectId: 'proj-zelda',
    projectName: 'Zelda',
    projectSlot: 'sky',
    keyPath: 'wizard.thermal.derating_alert',
    locale: 'es-ES',
    ruleQaLabel: 'Char Overflow',
    ruleQaStatus: 'qa_error',
  },
  {
    id: 'lqa-prev-4',
    projectId: 'proj-servo',
    projectName: 'Servo',
    projectSlot: 'peach',
    keyPath: 'diagnostics.fault.overtemp_delta',
    locale: 'fr-FR',
    ruleQaLabel: 'Symbol π Verified',
    ruleQaStatus: 'approved',
  },
]

export const mockEnvironments: MockEnvironment[] = [
  {
    id: 'env-zelda-prod-v2',
    projectId: 'proj-zelda',
    name: 'prod-v2',
    isActiveProduction: true,
    clonedFrom: 'Cloned from stage',
    containerCount: 6,
    keyCount: 1840,
    svgCount: 124,
    statusKind: 'active_prod',
    statusLabel: 'Active Production',
    pendingChecksErrors: 0,
    updatedAt: '1h ago',
  },
  {
    id: 'env-zelda-stage',
    projectId: 'proj-zelda',
    name: 'stage',
    isActiveProduction: false,
    clonedFrom: 'Cloned from dev',
    containerCount: 6,
    keyCount: 1864,
    svgCount: 126,
    statusKind: 'ready_release',
    statusLabel: 'Ready for Release',
    pendingChecksErrors: 0,
    updatedAt: '14m ago',
  },
  {
    id: 'env-zelda-dev',
    projectId: 'proj-zelda',
    name: 'dev',
    isActiveProduction: false,
    clonedFrom: 'Base',
    containerCount: 6,
    keyCount: 1892,
    svgCount: 128,
    statusKind: 'active_dev',
    statusLabel: 'Active Dev',
    pendingChecksErrors: 0,
    updatedAt: '2m ago',
  },
  {
    id: 'env-zelda-prod-v1',
    projectId: 'proj-zelda',
    name: 'prod-v1',
    isActiveProduction: false,
    clonedFrom: 'Previous Prod',
    containerCount: 6,
    keyCount: 1790,
    svgCount: 118,
    statusKind: 'rollback_target',
    statusLabel: 'Rollback Target',
    pendingChecksErrors: 0,
    updatedAt: '6d ago',
  },

  {
    id: 'env-goselect-prod-v2',
    projectId: 'proj-goselect',
    name: 'prod-v4',
    isActiveProduction: true,
    clonedFrom: 'Cloned from stage',
    containerCount: 5,
    keyCount: 1920,
    svgCount: 112,
    statusKind: 'active_prod',
    statusLabel: 'Active Production',
    pendingChecksErrors: 0,
    updatedAt: '3h ago',
  },
  {
    id: 'env-goselect-stage',
    projectId: 'proj-goselect',
    name: 'stage',
    isActiveProduction: false,
    clonedFrom: 'Cloned from dev',
    containerCount: 5,
    keyCount: 1936,
    svgCount: 112,
    statusKind: 'ready_release',
    statusLabel: 'Ready for Release',
    pendingChecksErrors: 0,
    updatedAt: '32m ago',
  },
  {
    id: 'env-goselect-dev',
    projectId: 'proj-goselect',
    name: 'dev',
    isActiveProduction: false,
    clonedFrom: 'Base',
    containerCount: 5,
    keyCount: 1940,
    svgCount: 112,
    statusKind: 'active_dev',
    statusLabel: 'Active Dev',
    pendingChecksErrors: 0,
    updatedAt: '8m ago',
  },
  {
    id: 'env-goselect-prod-v1',
    projectId: 'proj-goselect',
    name: 'prod-v3',
    isActiveProduction: false,
    clonedFrom: 'Previous Prod',
    containerCount: 5,
    keyCount: 1890,
    svgCount: 109,
    statusKind: 'rollback_target',
    statusLabel: 'Rollback Target',
    pendingChecksErrors: 0,
    updatedAt: '12d ago',
  },

  {
    id: 'env-servo-prod-v1',
    projectId: 'proj-servo',
    name: 'prod-v1',
    isActiveProduction: true,
    clonedFrom: 'Cloned from stage',
    containerCount: 4,
    keyCount: 752,
    svgCount: 72,
    statusKind: 'active_prod',
    statusLabel: 'Active Production',
    pendingChecksErrors: 0,
    updatedAt: '2d ago',
  },
  {
    id: 'env-servo-stage',
    projectId: 'proj-servo',
    name: 'stage',
    isActiveProduction: false,
    clonedFrom: 'Cloned from dev',
    containerCount: 4,
    keyCount: 752,
    svgCount: 72,
    statusKind: 'ready_release',
    statusLabel: 'Ready for Release',
    pendingChecksErrors: 0,
    updatedAt: '45m ago',
  },
  {
    id: 'env-servo-dev',
    projectId: 'proj-servo',
    name: 'dev',
    isActiveProduction: false,
    clonedFrom: 'Base',
    containerCount: 4,
    keyCount: 758,
    svgCount: 72,
    statusKind: 'active_dev',
    statusLabel: 'Active Dev',
    pendingChecksErrors: 0,
    updatedAt: '19m ago',
  },
]

export const mockContainers: MockContainer[] = [
  {
    id: 'ctr-dashboard-ui',
    projectId: 'proj-zelda',
    slug: 'dashboard-ui',
    name: 'dashboard-ui',
    description: 'Core navigation, status badges & telemetry labels',
    staticTextCount: 420,
    svgCount: 18,
    pendingLqa: 14,
    completionPct: 96,
    segmentBreakdown: { publishedPct: 96, reviewPct: 4, fallbackPct: 0 },
    slotColor: 'sky',
    focusType: 'statictext',
    updatedAt: 'Updated 14m ago',
  },
  {
    id: 'ctr-drive-sizing',
    projectId: 'proj-zelda',
    slug: 'drive-sizing-wizard',
    name: 'drive-sizing-wizard',
    description: 'Torque, inertia & λ / π formula inputs for thermal derating',
    staticTextCount: 512,
    svgCount: 42,
    pendingLqa: 18,
    completionPct: 88,
    segmentBreakdown: { publishedPct: 88, reviewPct: 9, fallbackPct: 3 },
    slotColor: 'mint',
    focusType: 'statictext',
    updatedAt: 'Updated 22m ago',
  },
  {
    id: 'ctr-motor-wiring',
    projectId: 'proj-zelda',
    slug: 'motor-wiring-diagrams',
    name: 'motor-wiring-diagrams',
    description: 'Three-phase SVG schematics & terminal labels',
    staticTextCount: 94,
    svgCount: 46,
    pendingLqa: 16,
    completionPct: 82,
    segmentBreakdown: { publishedPct: 82, reviewPct: 0, fallbackPct: 18 },
    slotColor: 'peach',
    focusType: 'svg',
    updatedAt: 'Updated 1h ago',
  },
  {
    id: 'ctr-checkout-quotes',
    projectId: 'proj-zelda',
    slug: 'checkout-and-quotes',
    name: 'checkout-and-quotes',
    description: 'BOM export, RFQ & regional currency rules',
    staticTextCount: 368,
    svgCount: 8,
    pendingLqa: 0,
    completionPct: 94,
    segmentBreakdown: { publishedPct: 94, reviewPct: 6, fallbackPct: 0 },
    slotColor: 'cream',
    focusType: 'statictext',
    updatedAt: 'Updated 3h ago',
  },
  {
    id: 'ctr-error-diag',
    projectId: 'proj-zelda',
    slug: 'error-and-diagnostics',
    name: 'error-and-diagnostics',
    description: 'Fault codes, ΔT alarms & recovery steps',
    staticTextCount: 290,
    svgCount: 6,
    pendingLqa: 0,
    completionPct: 100,
    segmentBreakdown: { publishedPct: 100, reviewPct: 0, fallbackPct: 0 },
    slotColor: 'mint',
    focusType: 'statictext',
    updatedAt: 'Updated 6h ago',
  },
  {
    id: 'ctr-email-notif',
    projectId: 'proj-zelda',
    slug: 'email-notifications',
    name: 'email-notifications',
    description: 'Order confirmation & SLA alert templates',
    staticTextCount: 180,
    svgCount: 6,
    pendingLqa: 0,
    completionPct: 100,
    segmentBreakdown: { publishedPct: 100, reviewPct: 0, fallbackPct: 0 },
    slotColor: 'sky',
    focusType: 'statictext',
    updatedAt: 'Updated 1d ago',
  },
]

export const mockTargetLocales12 = [
  'de-DE',
  'fr-FR',
  'ja-JP',
  'zh-CN',
  'es-ES',
  'it-IT',
  'ko-KR',
  'pt-BR',
  'nl-NL',
  'sv-SE',
  'pl-PL',
  'fi-FI',
] as const

export const mockStaticTextKeys: MockStaticTextKey[] = [
  {
    id: 'key-torque-formula',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-drive-sizing',
    keyPath: 'wizard.torque.formula_hint',
    enUsValue: 'Calculate rotor flux λ = 2π · {inertia} in wizard.',
    translatorNotes: 'Displayed below the Rotor Flux input in Step 2 of Drive Sizing Wizard. Keep λ, 2π, and {inertia} intact.',
    formatMode: 'plain',
    maxLength: 75,
    translations: {
      'de-DE': {
        locale: 'de-DE',
        value: 'Rotorfluss λ = 2π · {inertia} im Assistenten berechnen.',
        status: 'approved',
        lqaConfidence: 97,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '12m ago',
      },
      'fr-FR': {
        locale: 'fr-FR',
        value: 'Calculer le flux rotorique λ = 2π · {inertia} ici.',
        status: 'approved',
        lqaConfidence: 98,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '1h ago',
      },
      'zh-CN': {
        locale: 'zh-CN',
        value: '在向导中计算转子磁通 λ = 2π · {inertia}。',
        status: 'ai_draft',
        lqaConfidence: 93,
        updatedBy: 'AI Localization',
        updatedAt: '24m ago',
      },
      'es-ES': {
        locale: 'es-ES',
        value: 'Calcular el flujo del rotor lambda = 2pi · {inertia} en el asistente de motor ABB.',
        status: 'qa_error',
        lqaConfidence: 74,
        updatedBy: 'AI Localization',
        updatedAt: '9m ago',
      },
    },
  },
  {
    id: 'key-motor-count-step',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-drive-sizing',
    keyPath: 'wizard.step2.motor_axis_summary',
    enUsValue: 'Configure {motor_count} coupled axes with minimum speed {rpm_min} RPM.',
    maxLength: 85,
    translations: {
      'de-DE': {
        locale: 'de-DE',
        value: '{motor_count} gekoppelte Achsen mit Mindestdrehzahl {rpm_min} U/min konfigurieren.',
        status: 'published',
        lqaConfidence: 99,
        updatedBy: 'Marcus Vance',
        updatedAt: '4h ago',
      },
      'fr-FR': {
        locale: 'fr-FR',
        value: 'Configurer {motor_count} axes couplés avec vitesse minimale {rpm_min} tr/min.',
        status: 'approved',
        lqaConfidence: 97,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '5h ago',
      },
      'ja-JP': {
        locale: 'ja-JP',
        value: '最小速度 {rpm_min} RPM で {motor_count} 個の結合軸を構成します。',
        status: 'published',
        lqaConfidence: 98,
        updatedBy: 'Kenji Sato',
        updatedAt: '1d ago',
      },
      'zh-CN': {
        locale: 'zh-CN',
        value: '配置 {motor_count} 个耦合轴，最低转速 {rpm_min} RPM。',
        status: 'published',
        lqaConfidence: 98,
        updatedBy: 'Wei Lin',
        updatedAt: '1d ago',
      },
    },
  },
  {
    id: 'key-thermal-qa-err',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-drive-sizing',
    keyPath: 'wizard.thermal.derating_alert',
    enUsValue: 'Warning: ambient ΔT exceeds {maxTemp}°C; reduce output current by 15%.',
    maxLength: 85,
    translations: {
      'de-DE': {
        locale: 'de-DE',
        value: 'Warnung: Umgebungstemperatur ΔT überschreitet {maxTemp}°C; Ausgangsstrom um 15 % reduzieren.',
        status: 'needs_review',
        lqaConfidence: 94,
        updatedBy: 'AI Localization',
        updatedAt: '9m ago',
      },
      'es-ES': {
        locale: 'es-ES',
        value: 'Advertencia: la temperatura ambiente supera los {maxTemp} C; reduzca la corriente.',
        status: 'qa_error',
        lqaConfidence: 74,
        updatedBy: 'AI Localization',
        updatedAt: '9m ago',
      },
      'fr-FR': {
        locale: 'fr-FR',
        value: 'Avertissement : ΔT ambiant dépasse {maxTemp}°C ; réduire le courant de sortie de 15 %.',
        status: 'published',
        lqaConfidence: 97,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '3h ago',
      },
    },
  },
  {
    id: 'key-brake-resistor-ohm',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-drive-sizing',
    keyPath: 'wizard.brake.resistor_min_ohm',
    enUsValue: 'Minimum braking resistor impedance must stay ≥ 18Ω for {motor_count} drives.',
    maxLength: 90,
    translations: {
      'de-DE': {
        locale: 'de-DE',
        value: 'Minimaler Bremswiderstand muss ≥ 18Ω für {motor_count} Antriebe bleiben.',
        status: 'published',
        lqaConfidence: 99,
        updatedBy: 'Aswin Rajan',
        updatedAt: '6h ago',
      },
      'fr-FR': {
        locale: 'fr-FR',
        value: 'La résistance de freinage minimale doit rester ≥ 18Ω pour {motor_count} variateurs.',
        status: 'published',
        lqaConfidence: 98,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '6h ago',
      },
      'zh-CN': {
        locale: 'zh-CN',
        value: '{motor_count} 台变频器的最小制动电阻阻抗必须保持 ≥ 18Ω。',
        status: 'ai_draft',
        lqaConfidence: 92,
        updatedBy: 'AI Localization',
        updatedAt: '35m ago',
      },
    },
  },
  {
    id: 'key-inertia-ratio-badge',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-drive-sizing',
    keyPath: 'wizard.inertia.load_ratio_label',
    enUsValue: 'Load-to-motor ratio J_L / {inertia} within optimal 2π damping band.',
    maxLength: 80,
    translations: {
      'de-DE': {
        locale: 'de-DE',
        value: 'Last-zu-Motor-Verhältnis J_L / {inertia} im optimalen 2π-Dämpfungsbereich.',
        status: 'approved',
        lqaConfidence: 96,
        updatedBy: 'Marcus Vance',
        updatedAt: '1d ago',
      },
      'ja-JP': {
        locale: 'ja-JP',
        value: '',
        status: 'missing',
        updatedBy: 'System Fallback',
        updatedAt: '2d ago',
      },
    },
  },
  {
    id: 'key-export-bom-cta',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-drive-sizing',
    keyPath: 'wizard.summary.export_sizing_sheet',
    enUsValue: 'Export Drive Sizing Report ({rpm_min}–3600 RPM)',
    maxLength: 60,
    translations: {
      'de-DE': {
        locale: 'de-DE',
        value: 'Antriebsauslegungsbericht exportieren ({rpm_min}–3600 U/min)',
        status: 'published',
        lqaConfidence: 99,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '3d ago',
      },
      'fr-FR': {
        locale: 'fr-FR',
        value: 'Exporter le rapport de dimensionnement ({rpm_min}–3600 tr/min)',
        status: 'published',
        lqaConfidence: 99,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '3d ago',
      },
      'ja-JP': {
        locale: 'ja-JP',
        value: 'ドライブ選定レポートを出力 ({rpm_min}–3600 RPM)',
        status: 'published',
        lqaConfidence: 97,
        updatedBy: 'Kenji Sato',
        updatedAt: '3d ago',
      },
      'zh-CN': {
        locale: 'zh-CN',
        value: '导出变频器选型报告 ({rpm_min}–3600 RPM)',
        status: 'published',
        lqaConfidence: 98,
        updatedBy: 'Wei Lin',
        updatedAt: '3d ago',
      },
    },
  },
  {
    id: 'key-shaft-phase-angle',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-drive-sizing',
    keyPath: 'wizard.phase.encoder_offset_hint',
    enUsValue: 'Zero encoder offset λ₀ before starting {motor_count}-axis synchronization.',
    maxLength: 88,
    translations: {
      'de-DE': {
        locale: 'de-DE',
        value: 'Geber-Offset λ₀ vor Start der {motor_count}-Achs-Synchronisation nullen.',
        status: 'needs_review',
        lqaConfidence: 90,
        updatedBy: 'AI Localization',
        updatedAt: '42m ago',
      },
      'zh-CN': {
        locale: 'zh-CN',
        value: '启动 {motor_count} 轴同步前将编码器偏置 λ₀ 归零。',
        status: 'ai_draft',
        lqaConfidence: 92,
        updatedBy: 'AI Localization',
        updatedAt: '42m ago',
      },
    },
  },
  {
    id: 'key-header-title',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-dashboard-ui',
    keyPath: 'header.drive_commission.title',
    enUsValue: 'Commission Drive {driveModel} ({count} axes)',
    maxLength: 65,
    translations: {
      'de-DE': {
        locale: 'de-DE',
        value: 'Antrieb {driveModel} in Betrieb nehmen ({count} Achsen)',
        status: 'published',
        lqaConfidence: 99,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '2d ago',
      },
      'zh-CN': {
        locale: 'zh-CN',
        value: '调试变频器 {driveModel}（{count} 轴）',
        status: 'published',
        lqaConfidence: 97,
        updatedBy: 'Fyodor Dostoevsky',
        updatedAt: '2d ago',
      },
    },
  },
]

export const mockSvgAssets: MockSvgAsset[] = [
  {
    id: 'svg-wiring-3phase',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-motor-wiring',
    keyPath: 'diagram.wiring.three_phase_400v',
    title: '3-Phase Motor Star Schematic (400V)',
    sizeKb: 14.0,
    updatedThisWeek: true,
    sha256: '9f4c82b12a7e3d409c8f1120b88e21a',
    enUsSvg: `<svg viewBox="0 0 260 140" xmlns="http://www.w3.org/2000/svg"><circle cx="130" cy="70" r="36" stroke="currentColor" stroke-width="2" fill="none"/><path d="M130 34 L130 70 M130 70 L98 90 M130 70 L162 90" stroke="#E0000D" stroke-width="2.5" stroke-linecap="round"/><text x="16" y="24" font-size="10" font-family="monospace" fill="currentColor">L1/L2/L3 Supply</text><text x="16" y="126" font-size="10" font-family="monospace" fill="currentColor">PE Ground</text><text x="174" y="74" font-size="10" font-family="monospace" fill="currentColor">Motor Stator</text></svg>`,
    localeSvgs: {
      'de-DE': `<svg viewBox="0 0 260 140" xmlns="http://www.w3.org/2000/svg"><circle cx="130" cy="70" r="36" stroke="currentColor" stroke-width="2" fill="none"/><path d="M130 34 L130 70 M130 70 L98 90 M130 70 L162 90" stroke="#E0000D" stroke-width="2.5" stroke-linecap="round"/><text x="16" y="24" font-size="10" font-family="monospace" fill="currentColor">L1/L2/L3 Netz</text><text x="16" y="126" font-size="10" font-family="monospace" fill="currentColor">PE Schutzleiter</text><text x="174" y="74" font-size="10" font-family="monospace" fill="currentColor">Motorstator</text></svg>`,
      'fr-FR': `<svg viewBox="0 0 260 140" xmlns="http://www.w3.org/2000/svg"><circle cx="130" cy="70" r="36" stroke="currentColor" stroke-width="2" fill="none"/><path d="M130 34 L130 70 M130 70 L98 90 M130 70 L162 90" stroke="#E0000D" stroke-width="2.5" stroke-linecap="round"/><text x="16" y="24" font-size="10" font-family="monospace" fill="currentColor">Alim. L1/L2/L3</text><text x="16" y="126" font-size="10" font-family="monospace" fill="currentColor">Terre PE</text><text x="174" y="74" font-size="10" font-family="monospace" fill="currentColor">Stator moteur</text></svg>`,
    },
    localizedLocales: ['de-DE', 'fr-FR'],
    fallbackLocales: ['ja-JP', 'zh-CN', 'es-ES', 'it-IT', 'ko-KR', 'pt-BR', 'nl-NL', 'sv-SE', 'pl-PL', 'fi-FI'],
    updatedAt: '3h ago',
  },
  {
    id: 'svg-inverter-dcbus',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-motor-wiring',
    keyPath: 'diagram.inverter.dc_bus_layout',
    title: 'Inverter DC Bus Capacitor Layout',
    sizeKb: 18,
    updatedThisWeek: true,
    sha256: '4a71e39c2b105f8d92014c77b8103e',
    enUsSvg: `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg"><path d="M24 34 H216 M24 86 H216" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M84 34 V54 M84 66 V86 M70 54 H98 M70 66 H98" stroke="#E0000D" stroke-width="2.2"/><path d="M156 34 V54 M156 66 V86 M142 54 H170 M142 66 H170" stroke="currentColor" stroke-width="2"/><text x="26" y="25" font-size="10" font-family="monospace" fill="currentColor">+DC</text><text x="26" y="102" font-size="10" font-family="monospace" fill="currentColor">-DC</text><text x="106" y="64" font-size="10" font-family="monospace" fill="currentColor">C_bus</text></svg>`,
    localizedLocales: ['de-DE', 'fr-FR', 'ja-JP', 'zh-CN', 'es-ES', 'it-IT', 'ko-KR', 'pt-BR', 'nl-NL', 'sv-SE', 'pl-PL', 'fi-FI'],
    fallbackLocales: [],
    updatedAt: '1d ago',
  },
  {
    id: 'svg-torque-curve',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-motor-wiring',
    keyPath: 'diagram.torque.speed_curve_pi',
    title: 'Torque / Speed Curve (ω = 2πn)',
    sizeKb: 11,
    updatedThisWeek: true,
    sha256: 'c209f18a44d7e13b77129a04e65c11',
    enUsSvg: `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg"><path d="M36 20 V96 H212" stroke="currentColor" stroke-width="2" fill="none"/><path d="M36 40 H128 Q170 40 202 84" stroke="#E0000D" stroke-width="2.5" fill="none" stroke-linecap="round"/><text x="44" y="34" font-size="10" font-family="monospace" fill="currentColor">T_max</text><text x="166" y="108" font-size="10" font-family="monospace" fill="currentColor">ω = 2πn</text></svg>`,
    localizedLocales: ['de-DE', 'ja-JP', 'zh-CN'],
    fallbackLocales: ['fr-FR', 'es-ES', 'it-IT', 'ko-KR', 'pt-BR', 'nl-NL', 'sv-SE', 'pl-PL', 'fi-FI'],
    updatedAt: '2d ago',
  },
  {
    id: 'svg-cooling-airflow',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-motor-wiring',
    keyPath: 'diagram.cooling.rear_airflow',
    title: 'Rear Heatsink Cooling Airflow',
    sizeKb: 16,
    updatedThisWeek: false,
    sha256: '71bd04f9a3e812c4059d1a227b9e44',
    enUsSvg: `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg"><rect x="78" y="24" width="84" height="72" rx="10" stroke="currentColor" stroke-width="2" fill="none"/><path d="M40 44 H70 M40 60 H70 M40 76 H70" stroke="#0F766E" stroke-width="2" stroke-linecap="round"/><path d="M170 44 H204 M196 38 L204 44 L196 50" stroke="#E0000D" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M170 76 H204 M196 70 L204 76 L196 82" stroke="#E0000D" stroke-width="2" fill="none" stroke-linecap="round"/><text x="98" y="64" font-size="10" font-family="monospace" fill="currentColor">ΔT ≤ 40°</text></svg>`,
    localizedLocales: ['de-DE', 'fr-FR', 'zh-CN', 'ja-JP'],
    fallbackLocales: ['es-ES', 'it-IT', 'ko-KR', 'pt-BR', 'nl-NL', 'sv-SE', 'pl-PL', 'fi-FI'],
    updatedAt: '9d ago',
  },
  {
    id: 'svg-pe-grounding',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-motor-wiring',
    keyPath: 'diagram.safety.pe_grounding',
    title: 'Protective Earth (PE) Grounding Symbol',
    sizeKb: 8,
    updatedThisWeek: false,
    sha256: 'e812a4b50f19c34d88712b90c31f07',
    enUsSvg: `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg"><circle cx="120" cy="60" r="36" stroke="currentColor" stroke-width="2" fill="none"/><path d="M120 34 V62 M98 62 H142 M105 71 H135 M112 80 H128" stroke="#E0000D" stroke-width="2.5" stroke-linecap="round"/><text x="166" y="64" font-size="11" font-family="monospace" fill="currentColor">PE</text></svg>`,
    localizedLocales: ['de-DE', 'fr-FR', 'ja-JP', 'zh-CN', 'es-ES', 'it-IT', 'ko-KR', 'pt-BR', 'nl-NL', 'sv-SE', 'pl-PL', 'fi-FI'],
    fallbackLocales: [],
    updatedAt: '14d ago',
  },
  {
    id: 'svg-encoder-pinout',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    containerId: 'ctr-motor-wiring',
    keyPath: 'diagram.encoder.pinout_m12',
    title: 'M12 Encoder Connector Pinout',
    sizeKb: 15,
    updatedThisWeek: true,
    sha256: '3d94c7e120ab48f61923dc04e55a82',
    enUsSvg: `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg"><circle cx="120" cy="60" r="34" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="120" cy="40" r="4" fill="#E0000D"/><circle cx="102" cy="56" r="4" fill="currentColor"/><circle cx="138" cy="56" r="4" fill="currentColor"/><circle cx="108" cy="76" r="4" fill="currentColor"/><circle cx="132" cy="76" r="4" fill="currentColor"/><text x="166" y="44" font-size="10" font-family="monospace" fill="currentColor">1: +24V</text><text x="166" y="62" font-size="10" font-family="monospace" fill="currentColor">2: A+</text><text x="166" y="80" font-size="10" font-family="monospace" fill="currentColor">3: B+</text></svg>`,
    localizedLocales: ['de-DE', 'fr-FR'],
    fallbackLocales: ['ja-JP', 'zh-CN', 'es-ES', 'it-IT', 'ko-KR', 'pt-BR', 'nl-NL', 'sv-SE', 'pl-PL', 'fi-FI'],
    updatedAt: '4h ago',
  },
]

export const mockStaticTextHistory: Record<string, MockStaticTextVersion[]> = {
  'key-torque-formula': [
    {
      version: 6,
      timestamp: '2026-12-18 14:12',
      actor: 'Fyodor Dostoevsky',
      status: 'approved',
      reason: 'Aligned de-DE and fr-FR with ABB Drives Glossary v4',
      enUsValue: 'Calculate rotor flux λ = 2π · {inertia} in wizard.',
    },
    {
      version: 5,
      timestamp: '2026-12-16 09:40',
      actor: 'Aswin Rajan',
      status: 'published',
      reason: 'Tightened maxLength guardrail to 75 chars for mobile wizard',
      enUsValue: 'Calculate rotor flux λ = 2π · {inertia} in wizard.',
    },
    {
      version: 4,
      timestamp: '2026-12-12 16:05',
      actor: 'AI Localization',
      status: 'ai_draft',
      reason: 'Generated initial zh-CN & es-ES target drafts',
      enUsValue: 'Compute rotor flux λ = 2π · {inertia} in drive wizard.',
    },
  ],
}

export const mockGlossary: MockGlossaryEntry[] = [
  {
    id: 'gl-goselect',
    term: 'GoSelect',
    targetLocale: 'ALL',
    preferredTranslation: 'GoSelect',
    forbidden: false,
    domain: 'Brand',
    ruleType: 'non_translatable',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    equivalents: { 'de-DE': 'GoSelect', 'fr-FR': 'GoSelect', 'ja-JP': 'GoSelect' },
    usageCount: 412,
    enabled: true,
  },
  {
    id: 'gl-zelda',
    term: 'Zelda',
    targetLocale: 'ALL',
    preferredTranslation: 'Zelda',
    forbidden: false,
    domain: 'Brand',
    ruleType: 'non_translatable',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    equivalents: { 'de-DE': 'Zelda', 'fr-FR': 'Zelda', 'ja-JP': 'Zelda' },
    usageCount: 628,
    enabled: true,
  },
  {
    id: 'gl-symbols',
    term: 'λ / π / Ω / ΔT',
    targetLocale: 'ALL',
    preferredTranslation: 'λ / π / Ω / ΔT (Verbatim)',
    forbidden: false,
    domain: 'Engineering',
    ruleType: 'protected_symbol',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    equivalents: { 'de-DE': 'Verbatim', 'fr-FR': 'Verbatim', 'es-ES': 'Verbatim' },
    usageCount: 1294,
    enabled: true,
  },
  {
    id: 'gl-drive-sizing-global',
    term: 'Drive Sizing',
    targetLocale: 'de-DE',
    preferredTranslation: 'Antriebsauslegung',
    forbidden: false,
    domain: 'Drives',
    ruleType: 'approved_equivalent',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    equivalents: { 'de-DE': 'Antriebsauslegung', 'fr-FR': 'Dimensionnement' },
    usageCount: 318,
    enabled: true,
  },
  {
    id: 'gl-drive-sizing-zelda',
    term: 'Drive Sizing',
    targetLocale: 'de-DE',
    preferredTranslation: 'Zelda-Antriebsdimensionierung',
    forbidden: false,
    domain: 'Drives',
    ruleType: 'approved_equivalent',
    scope: 'proj-zelda',
    scopeLabel: 'Zelda Override',
    equivalents: { 'de-DE': 'Zelda-Antriebsdimensionierung', 'fr-FR': 'Dimensionnement Zelda' },
    usageCount: 84,
    enabled: true,
  },
  {
    id: 'gl-cheap-basic',
    term: 'Cheap / Basic',
    targetLocale: 'ALL',
    preferredTranslation: 'Standard / Entry',
    forbidden: true,
    domain: 'Brand Tone',
    ruleType: 'forbidden',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    equivalents: { 'en-US': 'Standard / Entry', 'de-DE': 'Standard / Basis' },
    usageCount: 19,
    enabled: true,
  },
  {
    id: 'gl-1',
    term: 'Frequency Converter',
    targetLocale: 'de-DE',
    preferredTranslation: 'Frequenzumrichter',
    forbidden: false,
    domain: 'Drives',
    ruleType: 'approved_equivalent',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    equivalents: { 'de-DE': 'Frequenzumrichter', 'fr-FR': 'Convertisseur de fréquence' },
    usageCount: 540,
    enabled: true,
  },
  {
    id: 'gl-2',
    term: 'Frequency Converter',
    targetLocale: 'de-DE',
    preferredTranslation: 'Spannungswandler',
    forbidden: true,
    domain: 'Drives',
    ruleType: 'forbidden',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    equivalents: { 'de-DE': 'Use Frequenzumrichter' },
    usageCount: 12,
    enabled: true,
  },
]

export const mockTranslationMemory: MockTranslationMemoryEntry[] = [
  {
    id: 'tm-1',
    sourceText: 'Calculate rotor flux λ = 2π · {inertia} in wizard.',
    targetLocale: 'de-DE',
    targetText: 'Rotorfluss λ = 2π · {inertia} im Assistenten berechnen.',
    scope: 'proj-zelda',
    scopeLabel: 'Zelda Override',
    usageCount: 142,
    approvedBy: 'Fyodor Dostoevsky',
    updatedAt: '12m ago',
  },
  {
    id: 'tm-2',
    sourceText: 'Export {count} drive items to BOM sheet.',
    targetLocale: 'de-DE',
    targetText: '{count} Antriebspositionen in Stückliste exportieren.',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    usageCount: 386,
    approvedBy: 'Marcus Vance',
    updatedAt: '2h ago',
  },
  {
    id: 'tm-3',
    sourceText: 'Configure {motor_count} coupled axes with minimum speed {rpm_min} RPM.',
    targetLocale: 'fr-FR',
    targetText: 'Configurer {motor_count} axes couplés avec vitesse minimale {rpm_min} tr/min.',
    scope: 'global',
    scopeLabel: 'Global Corporate Base',
    usageCount: 215,
    approvedBy: 'Fyodor Dostoevsky',
    updatedAt: '1d ago',
  },
  {
    id: 'tm-4',
    sourceText: 'Warning: ambient ΔT exceeds {maxTemp}°C; reduce output current by 15%.',
    targetLocale: 'fr-FR',
    targetText: 'Avertissement : ΔT ambiant dépasse {maxTemp}°C ; réduire le courant de sortie de 15 %.',
    scope: 'proj-zelda',
    scopeLabel: 'Zelda Override',
    usageCount: 94,
    approvedBy: 'Fyodor Dostoevsky',
    updatedAt: '3d ago',
  },
]

export const mockAuditLogs: MockAuditLog[] = [
  {
    id: 'aud-101',
    timestamp: '2026-12-18 14:12:08',
    actorName: 'Aswin Rajan',
    actorEmail: 'aswin.rajan@in.abb.com',
    action: 'PROD_ALIAS_SWITCH',
    projectId: 'proj-zelda',
    environmentName: 'prod-v2',
    targetKey: 'alias.active_production',
    beforeValue: 'prod-v1 (sha256:81c2..f4a1)',
    afterValue: 'prod-v2 (sha256:e9b0..12d8)',
    sha256Hash: 'e9b0c4128d7a3f1190c2b488112d8a4e',
    hotfixReason: 'Release Q4 Drive Sizing Wizard v2.4',
  },
  {
    id: 'aud-102',
    timestamp: '2026-12-18 13:48:22',
    actorName: 'Fyodor Dostoevsky',
    actorEmail: 'fyodor.dostoevsky@in.abb.com',
    action: 'LQA_APPROVE',
    projectId: 'proj-zelda',
    environmentName: 'stage',
    targetKey: 'wizard.torque.formula_hint [fr-FR]',
    beforeValue: 'Calculer le flux rotorique λ = 2π · {inertia} pour ΔT ≤ 40°C.',
    afterValue: 'Calculer le flux rotorique λ = 2π · {inertia} pour ΔT ≤ 40°C et R = 12Ω.',
    sha256Hash: '7b41f92a33c109e8d2f4a19908c71e2b',
  },
  {
    id: 'aud-103',
    timestamp: '2026-12-18 12:15:40',
    actorName: 'John Doe',
    actorEmail: 'john.doe@in.abb.com',
    action: 'SVG_ASSET_UPLOAD',
    projectId: 'proj-goselect',
    environmentName: 'dev',
    targetKey: 'diagrams.sizing.torque_curve [de-DE]',
    beforeValue: 'en-US fallback',
    afterValue: 'sha256:94b2..c81f (14.2 KB)',
    sha256Hash: '94b2e108a7f54d12c81f0039a1b2c3d4',
  },
  {
    id: 'aud-104',
    timestamp: '2026-12-18 11:02:19',
    actorName: 'Aswin Rajan',
    actorEmail: 'aswin.rajan@in.abb.com',
    action: 'ENV_CLONE_COMPLETED',
    projectId: 'proj-servo',
    environmentName: 'stage',
    targetKey: 'env.servo.stage',
    beforeValue: 'dev (708 keys)',
    afterValue: 'stage (708 keys, 72 SVGs)',
    sha256Hash: '3a90f12b44d81e77c901a2b3c4d5e6f7',
  },
  {
    id: 'aud-105',
    timestamp: '2026-12-18 10:34:05',
    actorName: 'Aswin Rajan',
    actorEmail: 'aswin.rajan@in.abb.com',
    action: 'LIVE_HOTFIX',
    projectId: 'proj-zelda',
    environmentName: 'prod-v2',
    targetKey: 'wizard.torque.formula_hint [de-DE]',
    beforeValue: 'Rotorfluss berechnen mit λ = 2π · f · {inertia} (alt)',
    afterValue: 'Rotorfluss berechnen mit λ = 2π · f · {inertia}',
    sha256Hash: '528dd6b52805a78fdeffe9d2c981aa692407e2c6455c2824e728a4c352ab03d6',
    hotfixReason: 'Urgent compliance fix for German drive commissioning sheet',
  },
  {
    id: 'aud-106',
    timestamp: '2026-12-18 09:51:12',
    actorName: 'Central AI Engine',
    actorEmail: 'ai-engine@contentdesk.internal',
    action: 'BATCH_AI_TRANSLATE',
    projectId: 'proj-zelda',
    environmentName: 'dev',
    targetKey: 'drive.commissioning.wizard (18 keys)',
    beforeValue: '0 AI drafts',
    afterValue: '18 AI drafts generated (100% symbol lock intact)',
    sha256Hash: 'c71d9401f2a8b34e9012c4d5e6f7a8b9',
  },
  {
    id: 'aud-107',
    timestamp: '2026-12-18 09:14:33',
    actorName: 'John Doe',
    actorEmail: 'john.doe@in.abb.com',
    action: 'STATICTEXT_UPDATE',
    projectId: 'proj-zelda',
    environmentName: 'dev',
    targetKey: 'wizard.motor.overload_warning [en-US]',
    beforeValue: 'Motor overload threshold exceeded.',
    afterValue: 'Motor overload threshold I²t exceeded ({limit}%).',
    sha256Hash: 'a41e82c9f0123b4567890abcdef12345',
  },
  {
    id: 'aud-108',
    timestamp: '2026-12-17 18:22:10',
    actorName: 'Aswin Rajan',
    actorEmail: 'aswin.rajan@in.abb.com',
    action: 'RBAC_PERMISSION_UPDATED',
    projectId: 'proj-zelda',
    environmentName: 'Platform',
    targetKey: 'Localization Reviewer:content.upload_svg',
    beforeValue: 'revoked',
    afterValue: 'granted',
    sha256Hash: '8b2c4d6e8f0123456789abcdef012345',
  },
  {
    id: 'aud-109',
    timestamp: '2026-12-17 16:40:00',
    actorName: 'CI Delivery Token',
    actorEmail: 'token-zelda-ci@api.contentdesk.internal',
    action: 'API_BUNDLE_FETCH',
    projectId: 'proj-goselect',
    environmentName: 'stage',
    targetKey: 'delivery.bundle.json [de-DE]',
    beforeValue: 'etag:v41',
    afterValue: 'etag:v42 (200 OK)',
    sha256Hash: '1f2e3d4c5b6a79808172635445362718',
  },
  {
    id: 'aud-110',
    timestamp: '2026-12-17 15:10:44',
    actorName: 'Aswin Rajan',
    actorEmail: 'aswin.rajan@in.abb.com',
    action: 'SOFT_DELETE_KEY',
    projectId: 'proj-zelda',
    environmentName: 'dev',
    targetKey: 'legacy.motor.deprecated_banner',
    beforeValue: 'Legacy Drive Banner',
    afterValue: 'Soft-deleted (Replaced by v2.4 banner)',
    sha256Hash: '99887766554433221100ffeeddccbbaa',
  },
  {
    id: 'aud-111',
    timestamp: '2026-12-17 11:05:19',
    actorName: 'Central AI Engine',
    actorEmail: 'ai-engine@contentdesk.internal',
    action: 'BATCH_AI_TRANSLATE',
    projectId: 'proj-goselect',
    environmentName: 'dev',
    targetKey: 'checkout.bom.export (12 keys)',
    beforeValue: '0 AI drafts',
    afterValue: '12 AI drafts generated',
    sha256Hash: '445566778899aabbccddeeff00112233',
  },
]

export const mockBackups: MockBackupRecord[] = [
  { id: 'bkp-001', createdAt: '2026-12-18 02:00:00 UTC', type: 'Full', sizeMb: 428.4, status: 'Verified', sha256: '4f91a2c8e0b3771d' },
  { id: 'bkp-002', createdAt: '2026-12-17 14:00:00 UTC', type: 'Differential', sizeMb: 42.1, status: 'Completed', sha256: '9c18d7e4a2b1093f' },
]

export const mockNotifications: MockNotification[] = [
  {
    id: 'notif-1',
    title: 'Items awaiting LQA Review',
    body: 'Scoped AI drafts and Rule QA flags are ready for sign-off.',
    timeAgo: '9m ago',
    unread: true,
    tone: 'review',
    href: '/lqa',
    permission: 'lqa.review',
  },
  {
    id: 'notif-2',
    title: 'Rule QA Flag on wizard.thermal.derating_alert',
    body: 'Missing ΔT symbol in es-ES translation.',
    timeAgo: '18m ago',
    unread: true,
    tone: 'review',
    href: '/lqa',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-stage',
    permission: 'lqa.review',
  },
  {
    id: 'notif-3',
    title: 'Zelda prod-v2 Alias Verified',
    body: 'All 24 locales healthy with en-US fallback active.',
    timeAgo: '1h ago',
    unread: true,
    tone: 'prod',
    href: '/environments',
    projectId: 'proj-zelda',
    environmentId: 'env-zelda-prod-v2',
  },
]

export function getUserWithPermissions(user: MockUser) {
  const role = mockRoles.find((r) => r.id === user.roleId) ?? mockRoles[mockRoles.length - 1]!
  return {
    ...user,
    mustChangePassword: Boolean(user.mustChangePassword),
    permissions: role.permissions,
  }
}

export const mockDb = {
  currentUserEmail: 'aswin.rajan@in.abb.com',
  projects: mockProjects,
  environments: mockEnvironments,
  containers: mockContainers,
  staticTextKeys: mockStaticTextKeys,
  staticTextHistory: mockStaticTextHistory,
  svgAssets: mockSvgAssets,
  glossary: mockGlossary,
  translationMemory: mockTranslationMemory,
  roles: mockRoles,
  users: mockUsers,
  lqaPreviewItems: mockLqaPreviewItems,
  lqaQueueItems: mockLqaQueueItems,
  lqaApprovedToday: 48,
  auditLogs: mockAuditLogs,
  backups: mockBackups,
  notifications: mockNotifications,
  allowedWebhookHosts: ['hooks.abb.com', 'ci.in.abb.com', 'webhooks.abb-digital.com'],
  masterData: {
    aiConfig: {
      provider: 'Azure OpenAI Enterprise' as
        | 'Azure OpenAI Enterprise'
        | 'OpenAI'
        | 'Google Gemini'
        | 'Ollama Local',
      modelDeployment: 'gpt-4o-abb-enterprise-prod',
      endpointUrl: 'https://abb-contentdesk-ai.openai.azure.com/',
      maskedApiKey: 'sk-az-••••••••••••••••••••9c4f',
      rawApiKey: 'sk-az-8f31d9c04e7b2a195e4a9c4f',
      temperature: '0.15 — Deterministic',
      registerTone: 'Technical / Standard' as
        | 'Technical / Standard'
        | 'Industrial Safety & Compliance'
        | 'UI Microcopy (Concise)',
      strictSymbolLock: true,
      mandatoryLqaGate: true,
      excludeSvgFromAi: true,
      connectionStatus: 'Connected' as 'Connected' | 'Degraded' | 'Disconnected',
      latencyMs: 184,
      lastTestedAt: '2 mins ago',
    },
    locales: [
      { code: 'en-US', name: 'English (United States)', fallbackChain: ['en-US'], isBase: true, isActive: true },
      { code: 'de-DE', name: 'German (Germany)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'fr-FR', name: 'French (France)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'fr-CA', name: 'French (Canada)', fallbackChain: ['fr-FR', 'en-US'], isBase: false, isActive: true },
      { code: 'es-ES', name: 'Spanish (Spain)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'ja-JP', name: 'Japanese (Japan)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'zh-CN', name: 'Chinese (Simplified)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'it-IT', name: 'Italian (Italy)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'pt-BR', name: 'Portuguese (Brazil)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'ko-KR', name: 'Korean (South Korea)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'nl-NL', name: 'Dutch (Netherlands)', fallbackChain: ['en-US'], isBase: false, isActive: true },
      { code: 'sv-SE', name: 'Swedish (Sweden)', fallbackChain: ['en-US'], isBase: false, isActive: true },
    ],
    allowedDomains: [
      {
        id: 'dom-1',
        domain: 'in.abb.com',
        description: 'ABB India Corporate Directory (Primary)',
        isDefault: true,
        active: true,
        addedAt: '2026-01-15',
      },
    ],
  },
  rbacMatrix: {
    totalInternalAccounts: 28,
    pendingPromotionCount: 2,
    roles: [
      {
        id: 'role-admin',
        name: 'Admin',
        description: 'Full global access, RBAC, AI engine & SQL backups',
        userCount: 2,
        tone: 'red' as const,
        grantedKeys: [
          'content.view_keys',
          'content.edit_statictext',
          'content.delete_keys',
          'content.upload_svg',
          'content.excel_import',
          'ai.batch_translate',
          'ai.glossary_tm',
          'ai.central_config',
          'lqa.review_approve',
          'lqa.edit_rejected',
          'lqa.manage_containers',
          'lqa.clone_envs',
          'lqa.prod_switch_hotfix',
          'lqa.rollback_prod',
          'lqa.export_bundles',
          'lqa.manage_tokens',
          'lqa.manage_webhooks',
          'audit.view_trail',
          'audit.verify_sha256',
          'admin.master_data',
          'admin.rbac_manage',
          'admin.sql_backup',
        ],
      },
      {
        id: 'role-manager',
        name: 'Manager',
        description: 'Project/Env management & Production Publishing',
        userCount: 4,
        tone: 'sky' as const,
        grantedKeys: [
          'content.view_keys',
          'content.edit_statictext',
          'content.delete_keys',
          'content.upload_svg',
          'content.excel_import',
          'ai.batch_translate',
          'ai.glossary_tm',
          'lqa.review_approve',
          'lqa.edit_rejected',
          'lqa.manage_containers',
          'lqa.clone_envs',
          'lqa.prod_switch_hotfix',
          'lqa.rollback_prod',
          'lqa.export_bundles',
          'lqa.manage_tokens',
          'lqa.manage_webhooks',
          'audit.view_trail',
        ],
      },
      {
        id: 'role-editor',
        name: 'Content Editor',
        description: 'Author StaticText/SVGs, Excel import & AI drafts',
        userCount: 8,
        tone: 'mint' as const,
        grantedKeys: [
          'content.view_keys',
          'content.edit_statictext',
          'content.upload_svg',
          'content.excel_import',
          'ai.batch_translate',
          'ai.glossary_tm',
          'lqa.edit_rejected',
          'lqa.manage_containers',
          'lqa.export_bundles',
          'audit.view_trail',
        ],
      },
      {
        id: 'role-reviewer',
        name: 'Localization Reviewer',
        description: 'LQA review queue, approve locales, Excel conflicts & Glossary/TM',
        userCount: 6,
        tone: 'primary' as const,
        grantedKeys: [
          'content.view_keys',
          'content.edit_statictext',
          'content.excel_import',
          'ai.batch_translate',
          'ai.glossary_tm',
          'lqa.review_approve',
          'lqa.edit_rejected',
          'lqa.export_bundles',
          'audit.view_trail',
        ],
      },
      {
        id: 'role-dev',
        name: 'Developer',
        description: 'Exports (.json/.xlsx/.zip), API keys & Webhooks',
        userCount: 6,
        tone: 'cream' as const,
        grantedKeys: [
          'content.view_keys',
          'content.upload_svg',
          'lqa.manage_containers',
          'lqa.clone_envs',
          'lqa.export_bundles',
          'lqa.manage_tokens',
          'lqa.manage_webhooks',
          'audit.view_trail',
        ],
      },
      {
        id: 'role-viewer',
        name: 'Read-Only Viewer',
        description: 'Auto-assigned on @in.abb.com self-sign-up (0 projects)',
        userCount: 2,
        tone: 'neutral' as const,
        grantedKeys: ['content.view_keys', 'lqa.export_bundles', 'audit.view_trail'],
      },
    ],
    users: [
      {
        id: 'usr-aswin',
        name: 'Aswin Rajan',
        email: 'aswin.rajan@in.abb.com',
        initials: 'AR',
        roleId: 'role-admin',
        roleName: 'Admin',
        status: 'Active' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: false,
        mustChangePassword: false,
        restrictAuditAccess: false,
        blockSoftDeleteOverride: false,
        scopes: [
          {
            projectId: 'proj-zelda',
            environmentIds: ['env-zelda-dev', 'env-zelda-stage', 'env-zelda-prod-v2'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'All Locales (12)',
          },
          {
            projectId: 'proj-goselect',
            environmentIds: ['env-goselect-dev', 'env-goselect-stage', 'env-goselect-prod-v2'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'All Locales (12)',
          },
          {
            projectId: 'proj-servo',
            environmentIds: ['env-servo-dev', 'env-servo-stage', 'env-servo-prod-v1'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'All Locales (12)',
          },
        ],
      },
      {
        id: 'usr-fyodor',
        name: 'Fyodor Dostoevsky',
        email: 'fyodor.dostoevsky@in.abb.com',
        initials: 'FD',
        roleId: 'role-reviewer',
        roleName: 'Localization Reviewer',
        status: 'Active' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: false,
        mustChangePassword: false,
        restrictAuditAccess: false,
        blockSoftDeleteOverride: true,
        scopes: [
          {
            projectId: 'proj-zelda',
            environmentIds: ['env-zelda-stage'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'de-DE, fr-FR, es-ES',
          },
          {
            projectId: 'proj-goselect',
            environmentIds: ['env-goselect-stage'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'All Locales (12)',
          },
        ],
      },
      {
        id: 'usr-john',
        name: 'John Doe',
        email: 'john.doe@in.abb.com',
        initials: 'JD',
        roleId: 'role-dev',
        roleName: 'Developer',
        status: 'Active' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: false,
        mustChangePassword: false,
        restrictAuditAccess: false,
        blockSoftDeleteOverride: true,
        scopes: [
          {
            projectId: 'proj-zelda',
            environmentIds: ['env-zelda-dev'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'All Locales (12)',
          },
          {
            projectId: 'proj-goselect',
            environmentIds: ['env-goselect-dev', 'env-goselect-stage'],
            containerSelection: 'Core Subset (3)',
            localeSelection: 'de-DE, fr-FR',
          },
        ],
      },
      {
        id: 'usr-linus',
        name: 'Linus Torvalds',
        email: 'linus.torvalds@in.abb.com',
        initials: 'LT',
        roleId: 'role-viewer',
        roleName: 'Read-Only Viewer',
        status: 'Active' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: true,
        mustChangePassword: false,
        restrictAuditAccess: false,
        blockSoftDeleteOverride: true,
        scopes: [],
      },
      {
        id: 'usr-william',
        name: 'William Shakespeare',
        email: 'william.shakespeare@in.abb.com',
        initials: 'WS',
        roleId: 'role-editor',
        roleName: 'Content Editor',
        status: 'Active' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: false,
        mustChangePassword: true,
        restrictAuditAccess: false,
        blockSoftDeleteOverride: true,
        scopes: [
          {
            projectId: 'proj-zelda',
            environmentIds: ['env-zelda-dev', 'env-zelda-stage'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'All Locales (12)',
          },
        ],
      },
      {
        id: 'usr-vikram',
        name: 'Vikram Menon',
        email: 'vikram.menon@in.abb.com',
        initials: 'VM',
        roleId: 'role-manager',
        roleName: 'Manager',
        status: 'Active' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: false,
        mustChangePassword: false,
        restrictAuditAccess: false,
        blockSoftDeleteOverride: false,
        scopes: [
          {
            projectId: 'proj-zelda',
            environmentIds: ['env-zelda-dev', 'env-zelda-stage', 'env-zelda-prod-v2'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'All Locales (12)',
          },
        ],
      },
      {
        id: 'usr-sneha',
        name: 'Sneha Kulkarni',
        email: 'sneha.kulkarni@in.abb.com',
        initials: 'SK',
        roleId: 'role-viewer',
        roleName: 'Read-Only Viewer',
        status: 'Active' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: true,
        mustChangePassword: false,
        restrictAuditAccess: false,
        blockSoftDeleteOverride: true,
        scopes: [],
      },
      {
        id: 'usr-rohan',
        name: 'Rohan Deshmukh',
        email: 'rohan.deshmukh@in.abb.com',
        initials: 'RD',
        roleId: 'role-dev',
        roleName: 'Developer',
        status: 'Deactivated' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: false,
        mustChangePassword: false,
        restrictAuditAccess: true,
        blockSoftDeleteOverride: true,
        scopes: [
          {
            projectId: 'proj-servo',
            environmentIds: ['env-servo-dev'],
            containerSelection: 'Core Subset (3)',
            localeSelection: 'All Locales (12)',
          },
        ],
      },
      {
        id: 'usr-divya',
        name: 'Divya Subramanian',
        email: 'divya.subramanian@in.abb.com',
        initials: 'DS',
        roleId: 'role-editor',
        roleName: 'Content Editor',
        status: 'Deactivated' as 'Active' | 'Locked' | 'Deactivated',
        isNewSelfSignup: false,
        mustChangePassword: false,
        restrictAuditAccess: false,
        blockSoftDeleteOverride: true,
        scopes: [
          {
            projectId: 'proj-goselect',
            environmentIds: ['env-goselect-dev'],
            containerSelection: 'All Containers (6)',
            localeSelection: 'All Locales (12)',
          },
        ],
      },
      ...Array.from({ length: 19 }, (_, idx) => {
        const num = idx + 10
        const rolePool = [
          { roleId: 'role-editor', roleName: 'Content Editor' },
          { roleId: 'role-reviewer', roleName: 'Localization Reviewer' },
          { roleId: 'role-dev', roleName: 'Developer' },
          { roleId: 'role-manager', roleName: 'Manager' },
        ]
        const picked = rolePool[idx % rolePool.length]!
        const firstNames = [
          'Arjun', 'Neha', 'Siddharth', 'Pooja', 'Karthik', 'Anjali', 'Nikhil',
          'Shruti', 'Manish', 'Deepika', 'Varun', 'Swati', 'Aditya', 'Ritu',
          'Gaurav', 'Meenakshi', 'Pranav', 'Nandini', 'Harish',
        ]
        const lastNames = [
          'Patel', 'Bhat', 'Joshi', 'Kaur', 'Shetty', 'Saxena', 'Chatterjee',
          'Agarwal', 'Pillai', 'Rao', 'Gupta', 'Sen', 'Chopra', 'Reddy',
          'Malhotra', 'Kapoor', 'Bose', 'Jain', 'Tiwari',
        ]
        const fn = firstNames[idx] ?? `Engineer${num}`
        const ln = lastNames[idx] ?? 'ABB'
        return {
          id: `usr-seed-${num}`,
          name: `${fn} ${ln}`,
          email: `${fn.toLowerCase()}.${ln.toLowerCase()}@in.abb.com`,
          initials: `${fn[0]}${ln[0]}`,
          roleId: picked.roleId,
          roleName: picked.roleName,
          status: 'Active' as 'Active' | 'Locked' | 'Deactivated',
          isNewSelfSignup: false,
          mustChangePassword: false,
          restrictAuditAccess: false,
          blockSoftDeleteOverride: picked.roleId !== 'role-manager',
          scopes: [
            {
              projectId: idx % 2 === 0 ? 'proj-zelda' : 'proj-goselect',
              environmentIds: idx % 2 === 0 ? ['env-zelda-dev'] : ['env-goselect-stage'],
              containerSelection: 'All Containers (6)',
              localeSelection: 'All Locales (12)',
            },
          ],
        }
      }),
    ],
  },
  sqlBackup: {
    directory: '/var/backups/contentdesk',
    schedule: {
      enabled: true,
      frequency: 'Daily' as 'Daily' | 'Weekly',
      runTimeIst: '02:00 AM',
      dayOfWeek: 'Sunday',
      retentionCount: 7,
      autoCompression: true,
    },
    history: [
      {
        id: 'bkp-14',
        fileName: 'ContentDeskDb_20261218_020000.bak',
        type: 'Automated' as 'Automated' | 'Manual' | 'Restore',
        sizeMb: 42.8,
        createdAt: '2026-12-18 02:00:00 IST',
        compression: 'ZSTD (LEVEL=LOW)',
        notes: 'Scheduled Daily Automated Snapshot',
        status: 'Verified' as 'Verified' | 'Completed',
        sha256: '4f91a2c8e0b3771d9a01b2c3d4e5f601',
      },
      {
        id: 'bkp-13',
        fileName: 'ContentDeskDb_20261217_181500_pre_switch.bak',
        type: 'Manual' as 'Automated' | 'Manual' | 'Restore',
        sizeMb: 42.5,
        createdAt: '2026-12-17 18:15:00 IST',
        compression: 'ZSTD (LEVEL=LOW)',
        notes: 'Pre-deployment snapshot before Zelda prod-v2 alias switch',
        status: 'Verified' as 'Verified' | 'Completed',
        sha256: '9c18d7e4a2b1093f8811223344556677',
      },
      ...Array.from({ length: 12 }, (_, idx) => {
        const day = 17 - idx
        const isManual = idx === 2 || idx === 6 || idx === 10
        return {
          id: `bkp-${12 - idx}`,
          fileName: `ContentDeskDb_202612${String(Math.max(1, day)).padStart(2, '0')}_${isManual ? '143000_manual' : '020000'}.bak`,
          type: (isManual ? 'Manual' : 'Automated') as 'Automated' | 'Manual' | 'Restore',
          sizeMb: Number((42.4 - idx * 0.2).toFixed(1)),
          createdAt: `2026-12-${String(Math.max(1, day)).padStart(2, '0')} ${isManual ? '14:30:00' : '02:00:00'} IST`,
          compression: 'ZSTD (LEVEL=LOW)',
          notes: isManual ? 'Manual pre-import safety snapshot' : 'Scheduled Daily Automated Snapshot',
          status: 'Verified' as 'Verified' | 'Completed',
          sha256: `a${idx}91b2c3d4e5f60718293a4b5c6d7e8f`,
        }
      }),
    ],
  },
  apiTokens: [
    {
      id: 'tok-1',
      name: 'Zelda Web Prod Delivery',
      projectId: 'proj-zelda',
      projectName: 'Zelda',
      scopeType: 'production_alias',
      scopeLabel: '● production alias',
      accessMode: 'Read-Only',
      maskedPreview: 'cd_live_••••a1b2',
      lastUsed: '4 mins ago',
      hitCount: 312450,
      createdAt: '2026-10-12',
    },
    {
      id: 'tok-2',
      name: 'Zelda Stage CI Sync',
      projectId: 'proj-zelda',
      projectName: 'Zelda',
      scopeType: 'explicit_env',
      scopeLabel: 'stage',
      accessMode: 'Read-Write',
      maskedPreview: 'cd_stg_••••3c81',
      lastUsed: '1h ago',
      hitCount: 84190,
      createdAt: '2026-11-03',
    },
    {
      id: 'tok-3',
      name: 'GoSelect Portal Edge Read',
      projectId: 'proj-goselect',
      projectName: 'GoSelect',
      scopeType: 'production_alias',
      scopeLabel: '● production alias',
      accessMode: 'Read-Only',
      maskedPreview: 'cd_live_••••9f4c',
      lastUsed: '2h ago',
      hitCount: 21600,
      createdAt: '2026-11-19',
    },
  ] as MockApiToken[],
  webhookConfig: {
    endpointUrl: 'https://hooks.abb.com/contentdesk/events',
    maskedSecret: 'whsec_••••••••••••••••7e4b',
    events: ['production.alias_switched', 'hotfix.applied', 'import.completed'] as string[],
  },
  webhookDeliveries: [
    {
      id: 'del-1',
      event: 'production.alias_switched',
      statusCode: 200,
      durationMs: 42,
      timestamp: '2h ago',
      signaturePreview: 'X-ContentDesk-Signature: t=1766066400,v1=8f4a2c91e0b3...',
      endpointUrl: 'https://hooks.abb.com/contentdesk/events',
    },
    {
      id: 'del-2',
      event: 'import.completed',
      statusCode: 200,
      durationMs: 38,
      timestamp: '1d ago',
      signaturePreview: 'X-ContentDesk-Signature: t=1765980000,v1=3b19d47c2a10...',
      endpointUrl: 'https://hooks.abb.com/contentdesk/events',
    },
  ] as MockWebhookDelivery[],
  jobs: new Map<
    string,
    {
      jobId: string
      title: string
      stage: string
      progress: number
      status: 'queued' | 'running' | 'completed' | 'failed'
      ticks: number
      invalidateKeys: string[]
      onComplete?: () => void
    }
  >(),
}
