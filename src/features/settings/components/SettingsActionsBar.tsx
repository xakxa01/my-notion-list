import { Button } from '@heroui/button'

type SettingsActionsBarProps = {
  loadingDbs: boolean
  savingAccess: boolean
  reconnectLoading: boolean
  resettingStorage: boolean
  onRefreshDataSources: () => void
  onReconnectNotionAccess: () => void
  onResetStorage: () => void
}

export function SettingsActionsBar({
  loadingDbs,
  savingAccess,
  reconnectLoading,
  resettingStorage,
  onRefreshDataSources,
  onReconnectNotionAccess,
  onResetStorage,
}: SettingsActionsBarProps) {
  return (
    <div className="options-actions-row">
      <div className="options-actions">
        <Button
          className="options-btn"
          variant="bordered"
          size="sm"
          onPress={onRefreshDataSources}
          isDisabled={loadingDbs || savingAccess}
        >
          {loadingDbs ? 'Refreshing...' : 'Refresh accessible list'}
        </Button>
        <Button
          className="options-btn"
          variant="bordered"
          size="sm"
          onPress={onReconnectNotionAccess}
          isDisabled={loadingDbs || savingAccess || reconnectLoading}
          isLoading={reconnectLoading}
        >
          Reconnect Notion access
        </Button>
        <Button
          className="options-btn"
          variant="bordered"
          size="sm"
          onPress={onResetStorage}
          isDisabled={resettingStorage || loadingDbs}
        >
          {resettingStorage ? 'Resetting...' : 'Reset storage'}
        </Button>
      </div>
    </div>
  )
}
