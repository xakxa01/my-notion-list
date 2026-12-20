import { Tab, Tabs } from '@heroui/tabs'
import type { LinkSaveMode } from '@/features/settings/types'

type LinkSaveModeTabsProps = {
  value: LinkSaveMode
  onChange: (mode: LinkSaveMode) => void
}

export function LinkSaveModeTabs({ value, onChange }: LinkSaveModeTabsProps) {
  return (
    <div className="options-tabs-row">
      <Tabs
        selectedKey={value}
        onSelectionChange={(key) => onChange(String(key) as LinkSaveMode)}
      >
        <Tab key="ask" title="Ask before adding the link" />
        <Tab key="auto" title="Auto-add the link" />
        <Tab key="off" title="Do not save the link" />
      </Tabs>
    </div>
  )
}
