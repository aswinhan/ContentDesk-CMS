import { useState } from 'react'
import { Layers } from 'lucide-react'
import {
  CharcoalFilterBar,
  EmptyStateCard,
  PastelKpiCard,
  PillButton,
  SlidingTabs,
  StatusPill,
} from '@/design-system/primitives'
import { useUiShellStore } from '@/core/stores/useUiShellStore'

export function ScreenPlaceholder({
  title,
  subtitle,
  screenCode,
}: {
  title: string
  subtitle: string
  screenCode: string
}) {
  const [tab, setTab] = useState('overview')
  const [chip, setChip] = useState('all')
  const pushToast = useUiShellStore((s) => s.pushToast)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[26px] font-bold leading-[1.25] tracking-[-0.02em] text-text-primary">
              {title}
            </h1>
            <StatusPill status="approved" label={screenCode} />
          </div>
          <p className="text-[13px] text-text-secondary">{subtitle}</p>
        </div>
        <PillButton
          variant="primary"
          onClick={() =>
            pushToast({
              title: `${title} ready`,
              description: `Screen ${screenCode} scaffolded with Soft Industrial Clarity tokens.`,
              tone: 'success',
            })
          }
        >
          Verify Toast
        </PillButton>
      </div>

      <SlidingTabs
        layoutId={`tabs-${screenCode}`}
        value={tab}
        onValueChange={setTab}
        items={[
          { id: 'overview', label: 'Overview', badge: 12 },
          { id: 'history', label: 'Activity', badge: 3 },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PastelKpiCard
          slot="mint"
          label="Synced Items"
          value="1,420"
          subtitle="en-US baseline locked"
          icon={<Layers className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="peach"
          label="Pending Review"
          value="12"
          subtitle="Awaiting human LQA"
          icon={<Layers className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="cream"
          label="AI Drafts"
          value="38"
          subtitle="Glossary applied"
          icon={<Layers className="h-5 w-5" strokeWidth={1.75} />}
        />
        <PastelKpiCard
          slot="sky"
          label="Active Locales"
          value="24"
          subtitle="Fallback active"
          icon={<Layers className="h-5 w-5" strokeWidth={1.75} />}
        />
      </div>

      <CharcoalFilterBar
        layoutGroupId={`filter-${screenCode}`}
        chips={[
          { id: 'all', label: 'All', count: 24 },
          { id: 'active', label: 'Active', count: 18 },
        ]}
        activeChipId={chip}
        onChipChange={setChip}
      />

      <EmptyStateCard
        icon={<Layers className="h-6 w-6" strokeWidth={1.75} />}
        title={`${title} (${screenCode})`}
        description="Placeholder route wired into the floating ContentDesk CMS shell. Ready for feature implementation."
      />
    </div>
  )
}
