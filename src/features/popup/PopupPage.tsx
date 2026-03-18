import { PopupView } from '@/features/popup/components/PopupView'
import { usePopupController } from '@/features/popup/hooks/usePopupController'
import { useThemeMode } from '@/shared/theme/hooks/useThemeMode'

export default function PopupPage() {
  const { themeMode } = useThemeMode()
  const controller = usePopupController()
  return <PopupView controller={controller} themeMode={themeMode} />
}
