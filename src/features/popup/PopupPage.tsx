import { PopupView } from '@/features/popup/components/PopupView'
import { usePopupController } from '@/features/popup/hooks/usePopupController'

export default function PopupPage() {
  const controller = usePopupController()
  return <PopupView controller={controller} />
}
