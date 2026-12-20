import { SettingsView } from '@/features/settings/components/SettingsView'
import { useSettingsPage } from '@/features/settings/hooks/useSettingsPage'

export default function SettingsPage() {
  const controller = useSettingsPage()
  return <SettingsView state={controller.state} actions={controller.actions} />
}
