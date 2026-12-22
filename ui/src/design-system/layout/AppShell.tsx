import { Outlet } from 'react-router'
import { CommandPalette } from '@/design-system/layout/CommandPalette'
import { DevPersonaSwitcher } from '@/design-system/layout/DevPersonaSwitcher'
import { FloatingSidebar } from '@/design-system/layout/FloatingSidebar'
import { TopContextBar } from '@/design-system/layout/TopContextBar'
import { ToastStack } from '@/design-system/primitives/ToastStack'

export function AppShell() {
  return (
    <div className="flex min-h-screen w-full bg-canvas text-text-primary">
      <FloatingSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopContextBar />
        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 pt-3 pb-10 md:px-6">
          <Outlet />
        </main>
      </div>
      <CommandPalette />
      <ToastStack />
      <DevPersonaSwitcher />
    </div>
  )
}
