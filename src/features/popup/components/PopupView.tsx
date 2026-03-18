import { AuthPanel } from '@/features/popup/components/AuthPanel'
import { DataSourceOrderPanel } from '@/features/popup/components/DataSourceOrderPanel'
import { TemplatesPanel } from '@/features/popup/components/TemplatesPanel'
import { TopBar } from '@/features/popup/components/TopBar'
import type { PopupController } from '@/features/popup/hooks/usePopupController'
import type { ThemeMode } from '@/shared/theme/types'

type PopupViewProps = {
  controller: PopupController
  themeMode: ThemeMode
}

export function PopupView({ controller, themeMode }: PopupViewProps) {
  return (
    <div className="popup-shell" data-theme={themeMode}>
      <TopBar state={controller.topBar} actions={controller.topBarActions} />

      {controller.message && (
        <p
          className={`popup-message ${
            controller.token ? 'popup-message--connected' : 'popup-message--disconnected'
          }`}
        >
          {controller.message}
        </p>
      )}

      {!controller.token ? (
        <AuthPanel state={controller.auth} actions={controller.authActions} />
      ) : controller.loadingSources || controller.templatesLoading ? (
        <div className="loading-panel" aria-live="polite" aria-busy="true">
          <div className="loading-skeleton" />
          <div className="loading-skeleton loading-skeleton--short" />
          <div className="loading-skeleton loading-skeleton--mid" />
        </div>
      ) : controller.dataSources.length === 0 ? (
        <p className="popup-hint">
          No accessible data sources found for this account. Open Settings and refresh access.
        </p>
      ) : (
        <div className="popup-card">
          {controller.hasMultipleDataSources && controller.showDataSourceOrder && (
            <DataSourceOrderPanel state={controller.order} actions={controller.orderActions} />
          )}
          <TemplatesPanel state={controller.templates} actions={controller.templateActions} />
        </div>
      )}
    </div>
  )
}
