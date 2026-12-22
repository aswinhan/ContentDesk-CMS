import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'light' | 'dark'

export type ToastTone = 'info' | 'success' | 'warning' | 'error'

export interface ToastItem {
  id: string
  title: string
  description?: string
  tone: ToastTone
  durationMs?: number
}

export interface AsyncJobToastItem {
  jobId: string
  title: string
  stage: string
  progress: number
  status: 'queued' | 'running' | 'completed' | 'failed'
  error?: string
}

interface UiShellState {
  theme: ThemeMode
  sidebarCollapsed: boolean
  mobileDrawerOpen: boolean
  commandPaletteOpen: boolean
  createProjectModalOpen: boolean
  cloneEnvironmentModalOpen: boolean
  createContainerModalOpen: boolean
  activeProjectId: string
  activeEnvironmentId: string
  lqaPendingCount: number
  toasts: ToastItem[]
  activeJobs: Record<string, AsyncJobToastItem>
  masterDataDirty: boolean
  masterDataSaveHandler: (() => void) | null

  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  toggleSidebarCollapsed: () => void
  setMobileDrawerOpen: (open: boolean) => void
  setCommandPaletteOpen: (open: boolean) => void
  setCreateProjectModalOpen: (open: boolean) => void
  setCloneEnvironmentModalOpen: (open: boolean) => void
  setCreateContainerModalOpen: (open: boolean) => void
  setActiveScope: (projectId: string, environmentId: string) => void
  setLqaPendingCount: (count: number) => void

  pushToast: (toast: Omit<ToastItem, 'id'> & { id?: string }) => string
  dismissToast: (id: string) => void

  upsertAsyncJob: (job: AsyncJobToastItem) => void
  removeAsyncJob: (jobId: string) => void
  setMasterDataDirty: (dirty: boolean) => void
  setMasterDataSaveHandler: (handler: (() => void) | null) => void
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light'
  try {
    const stored = window.localStorage.getItem('contentdesk-theme')
    if (stored === 'dark' || stored === 'light') return stored
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark'
  } catch {
    // Ignore storage errors
  }
  return 'light'
}

export function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document === 'undefined') return
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark')
  } else {
    document.documentElement.removeAttribute('data-theme')
  }
  try {
    window.localStorage.setItem('contentdesk-theme', theme)
  } catch {
    // Ignore storage errors
  }
}

export const useUiShellStore = create<UiShellState>()(
  persist(
    (set, get) => ({
      theme: getInitialTheme(),
      sidebarCollapsed: false,
      mobileDrawerOpen: false,
      commandPaletteOpen: false,
      createProjectModalOpen: false,
      cloneEnvironmentModalOpen: false,
      createContainerModalOpen: false,
      activeProjectId: 'proj-zelda',
      activeEnvironmentId: 'env-zelda-stage',
      lqaPendingCount: 12,
      toasts: [],
      activeJobs: {},
      masterDataDirty: false,
      masterDataSaveHandler: null,

      setTheme: (theme) => {
        applyThemeToDom(theme)
        set({ theme })
      },
      toggleTheme: () => {
        const next: ThemeMode = get().theme === 'light' ? 'dark' : 'light'
        applyThemeToDom(next)
        set({ theme: next })
      },
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebarCollapsed: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileDrawerOpen: (mobileDrawerOpen) => set({ mobileDrawerOpen }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setCreateProjectModalOpen: (createProjectModalOpen) => set({ createProjectModalOpen }),
      setCloneEnvironmentModalOpen: (cloneEnvironmentModalOpen) =>
        set({ cloneEnvironmentModalOpen }),
      setCreateContainerModalOpen: (createContainerModalOpen) =>
        set({ createContainerModalOpen }),
      setActiveScope: (activeProjectId, activeEnvironmentId) =>
        set({ activeProjectId, activeEnvironmentId }),
      setLqaPendingCount: (lqaPendingCount) => set({ lqaPendingCount }),

      pushToast: (toast) => {
        const id = toast.id ?? `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        set((s) => ({
          toasts: [...s.toasts.slice(-4), { ...toast, id }],
        }))
        return id
      },
      dismissToast: (id) =>
        set((s) => ({
          toasts: s.toasts.filter((t) => t.id !== id),
        })),

      upsertAsyncJob: (job) =>
        set((s) => ({
          activeJobs: {
            ...s.activeJobs,
            [job.jobId]: job,
          },
        })),
      removeAsyncJob: (jobId) =>
        set((s) => {
          const next = { ...s.activeJobs }
          delete next[jobId]
          return { activeJobs: next }
        }),
      setMasterDataDirty: (masterDataDirty) => set({ masterDataDirty }),
      setMasterDataSaveHandler: (masterDataSaveHandler) => set({ masterDataSaveHandler }),
    }),
    {
      name: 'contentdesk-ui-shell',
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyThemeToDom(state.theme)
        }
      },
    },
  ),
)
