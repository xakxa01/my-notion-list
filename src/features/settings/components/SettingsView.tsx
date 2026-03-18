import { Switch } from '@heroui/switch'
import { IconMoonStars } from '@tabler/icons-react'
import { Spinner } from '@heroui/spinner'
import type {
  SettingsViewActions,
  SettingsViewState,
} from '@/features/settings/types'
import { DataSourceList } from '@/features/settings/components/DataSourceList'
import { LinkSaveModeTabs } from '@/features/settings/components/LinkSaveModeTabs'
import { SettingsActionsBar } from '@/features/settings/components/SettingsActionsBar'
import { SettingsLoadingState } from '@/features/settings/components/SettingsLoadingState'
import { SettingsNotice } from '@/features/settings/components/SettingsNotice'
import { ThemeReloadDialog } from '@/features/settings/components/ThemeReloadDialog'

type SettingsViewProps = {
  state: SettingsViewState
  actions: SettingsViewActions
}

export function SettingsView({ state, actions }: SettingsViewProps) {
  const noticeMessage =
    state.storageMessage || state.reconnectMessage || state.dbLoadMessage || null

  return (
    <div className="options-shell">
      <div className="options-container">
        <div className="options-header">
          <h1 className="options-title">Settings - My Notion List</h1>
          <label className="options-theme-toggle">
            <span className="options-theme-label">
              <IconMoonStars size={16} stroke={1.9} />
              Dark mode
            </span>
            <Switch
              isSelected={state.themeMode === 'dark'}
              onValueChange={actions.setThemeMode}
              size="sm"
            />
          </label>
        </div>

        <div className="options-section">
          <div className="options-card">
            <div className="options-card-head">
              <span className="options-card-title">Detected data sources</span>
              {state.savingAccess && <Spinner size="sm" className="options-inline-spinner" />}
            </div>

            <SettingsActionsBar
              loadingDbs={state.loadingDbs}
              savingAccess={state.savingAccess}
              reconnectLoading={state.reconnectLoading}
              resettingStorage={state.resettingStorage}
              onRefreshDataSources={actions.refreshDataSources}
              onReconnectNotionAccess={actions.reconnectNotionAccess}
              onResetStorage={actions.resetStorage}
            />

            {!state.loadingDbs && noticeMessage && <SettingsNotice message={noticeMessage} />}

            {state.loadingDbs && <SettingsLoadingState />}

            {!state.loadingDbs && state.databases.length > 0 && (
              <DataSourceList
                databases={state.databases}
                activeIds={state.activeIds}
                savingAccess={state.savingAccess}
                linkSaveMode={state.linkSaveMode}
                urlPropertySources={state.urlPropertySources}
                urlPropertyDefaults={state.urlPropertyDefaults}
                onToggleDataSource={actions.toggleDataSource}
                onSetDefaultUrlProperty={actions.setDefaultUrlProperty}
              />
            )}

            <LinkSaveModeTabs
              value={state.linkSaveMode}
              onChange={actions.setLinkSaveMode}
            />
          </div>
        </div>
      </div>

      <ThemeReloadDialog
        isOpen={state.isThemeDialogOpen}
        themeMode={state.pendingThemeMode}
        onCancel={actions.cancelThemeChange}
        onConfirm={actions.confirmThemeChange}
      />
    </div>
  )
}
